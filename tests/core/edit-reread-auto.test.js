// F1: an edit of a reply's change block is read again at once (MESSAGE_EDITED → the Re-read); an edit of its story text alone is
// not. Run on a whole host, so the listener, the Re-read and the replay are the real ones (the fake emit waits for its
// listeners, so the Re-read is done when editMessage returns); the unit tests of the parts are edit-block and edit-reread.
// An edit is made on the stored text, which holds the read block in its hidden comment, as SillyTavern's edit box shows it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { readRecord } from '../../core/persist.js';

const FOUND = 'Found.\n<Changes>\n+ item Torch | qty: 2\n</Changes>';
const ROPE = '+ item Torch | qty: 2\n+ item Rope';
const names = host => host.sdk.query('inventory.items').map(item => item.name);
const plain = value => JSON.parse(JSON.stringify(value ?? null));
const edit = (host, at, from, to) => host.st.editMessage(at, host.ctx.chat[at].mes.replace(from, to));
const addRope = (host, at) => edit(host, at, '+ item Torch | qty: 2', ROPE);

async function chat(t) {
    const host = await createHost(); t.after(() => host.close());
    await host.send('Find.', FOUND);
    const earlier = host.store.headIndex();
    await host.send('Act.', 'The road.');
    return { host, earlier };
}

// Replay == live: a rebuild, and a fresh host that loads this chat, both give the live head.
async function replays(t, host) {
    const live = plain(host.head());
    const loaded = await createHost({ st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
    t.after(() => loaded.close());
    assert.deepEqual(plain(loaded.head()), live, 'a reload reproduces the live state');
    host.store.rebuild();
    assert.deepEqual(plain(host.head()), live, 'replay == live');
}

test('a change block edit of an earlier reply is read again at once, and the later state holds it', async t => {
    const { host, earlier } = await chat(t);
    assert.deepEqual(names(host), ['Torch']);
    await addRope(host, earlier);
    assert.deepEqual(names(host), ['Rope', 'Torch'], 'the edited block reached the story');
    await replays(t, host);
});

test('a new block typed after the story is read and hidden', async t => {
    const { host } = await chat(t);
    const last = host.store.headIndex();
    await host.st.editMessage(last, 'The road.\n\n<Changes>\n+ item Lamp\n</Changes>');
    assert.deepEqual(names(host), ['Lamp', 'Torch']);
    assert.match(host.ctx.chat[last].mes, /<!-- STORY_SUITE_V2/);
    await replays(t, host);
});

test('a story text edit that leaves the change block alone does not read the reply again', async t => {
    const { host, earlier } = await chat(t);
    let rereads = 0;
    host.sdk.on('head', info => { if (info?.reason === 'reread') rereads += 1; });
    const receipts = plain(host.sdk.receipts());
    await edit(host, earlier, 'Found.', 'Found it at dawn, in the rain.');
    assert.equal(rereads, 0);
    assert.deepEqual(plain(host.sdk.receipts()), receipts);
    assert.deepEqual(names(host), ['Torch']);
});

test('story text typed after the hidden comment does not read the reply again', async t => {
    const { host, earlier } = await chat(t);
    let rereads = 0;
    host.sdk.on('head', info => { if (info?.reason === 'reread') rereads += 1; });
    assert.match(host.ctx.chat[earlier].mes, /-->$/);
    await host.st.editMessage(earlier, `${host.ctx.chat[earlier].mes}\nOne more line of story.`);
    await host.st.editMessage(earlier, `${host.ctx.chat[earlier].mes} And another.`);
    assert.equal(rereads, 0);
    assert.deepEqual(names(host), ['Torch']);
    await replays(t, host);
});

test('after an automatic Re-read, a manual Re-read leaves the state as it was', async t => {
    const { host, earlier } = await chat(t);
    await addRope(host, earlier);
    const live = plain(host.head());
    const again = await host.sdk.reread(earlier);
    assert.equal(again.ok, true, again.message);
    assert.deepEqual(plain(host.head()), live);
    await replays(t, host);
});

test('a delete of the reply after the edited one keeps the edit', async t => {
    const { host, earlier } = await chat(t);
    await addRope(host, earlier);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.deepEqual(names(host), ['Rope', 'Torch']);
    await replays(t, host);
});

test('a swipe away and back keeps what each swipe\'s edited block says', async t => {
    const { host } = await chat(t);
    const last = host.store.headIndex();
    await host.swipe('Another road.\n\n<Changes>\n+ item Map\n</Changes>');
    await edit(host, last, '+ item Map', '+ item Compass');
    assert.deepEqual(names(host), ['Compass', 'Torch']);
    const edited = plain(host.head().domains);
    await host.st.swipeTo(last, 0);
    assert.deepEqual(names(host), ['Torch']);
    await host.st.swipeTo(last, 1);
    assert.deepEqual(plain(host.head().domains), edited);
    await replays(t, host);
});

test('a rewind after an automatic Re-read branches with the edited block\'s items', async t => {
    const { host, earlier } = await chat(t);
    await addRope(host, earlier);
    await host.send('On.', 'A camp.\n\n<Changes>\n+ item Tent\n</Changes>');
    const at = host.store.headIndex();
    const rev = readRecord(host.ctx.chat[at]).receipts[0].rev;
    const back = await host.sdk.rewind({ index: at, beforeRev: rev });
    assert.equal(back.ok, true, back.message);
    assert.deepEqual(names(host), ['Rope', 'Torch']);
    await replays(t, host);
});

test('an edit while a reply is being written is not read, and the reader is told', async t => {
    const host = await createHost(); t.after(() => host.close());
    await host.send('Find.', FOUND);
    const first = host.store.headIndex();
    await host.turn.interceptor([], 100000, null, 'normal');
    await addRope(host, first);
    assert.deepEqual(names(host), ['Torch']);
    assert.ok(host.st.notices.some(notice => /Re-read once it is done/.test(notice.reason)), JSON.stringify(host.st.notices));
});

// A host whose first reply's block was edited while a reply was being written (the Re-read refused), that reply then done.
async function refused(t) {
    const host = await createHost(); t.after(() => host.close());
    await host.send('Find.', FOUND);
    const first = host.store.headIndex();
    await host.turn.interceptor([], 100000, null, 'normal');
    await addRope(host, first);
    await host.turn.onGenerationEnded();
    await host.send('Act.', 'The road.');
    let rereads = 0;
    host.sdk.on('head', info => { if (info?.reason === 'reread') rereads += 1; });
    assert.deepEqual(names(host), ['Torch']);
    return { host, first, rereads: () => rereads };
}

test('a block whose Re-read was refused is read by a later edit of the story text', async t => {
    const { host, first, rereads } = await refused(t);
    await edit(host, first, 'Found.', 'Found it.');
    assert.equal(rereads(), 1);
    assert.deepEqual(names(host), ['Rope', 'Torch']);
    await edit(host, first, 'Found it.', 'Found it at dawn.');
    assert.equal(rereads(), 1, 'once read, a story edit reads nothing');
    await replays(t, host);
});

test('after the Re-read button, a story text edit of a once-refused block reads nothing', async t => {
    const { host, first, rereads } = await refused(t);
    const result = await host.sdk.reread(first);
    assert.equal(result.ok, true, result.message);
    await edit(host, first, 'Found.', 'Found it.');
    assert.equal(rereads(), 1, 'the button\'s own');
    await replays(t, host);
});

// F1: an edit of a reply's change block is read again at once (MESSAGE_EDITED → the Re-read); an edit of its story text alone is
// not. Run on a whole host, so the listener, the Re-read and the replay are the real ones. Red until the listener is wired
// (events.js onTimelineChanged, see PLAN.md); the unit tests of the parts are in edit-block.test.js and edit-reread.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';

const FOUND = 'Found.\n<Changes>\n+ item Torch | qty: 2\n</Changes>';
const names = host => host.sdk.query('inventory.items').map(item => item.name);
// (the edit's listeners may finish after the call returns; a Re-read is a few ticks behind)
async function until(check) {
    for (let k = 0; k < 100 && !check(); k += 1) await new Promise(resolve => setTimeout(resolve, 10));
}
const plain = value => JSON.parse(JSON.stringify(value ?? null));

async function chat(t) {
    const host = await createHost(); t.after(() => host.close());
    await host.send('Find.', FOUND);
    const earlier = host.store.headIndex();
    await host.send('Act.', 'The road.');
    return { host, earlier };
}

test('a change block edit of an earlier reply is read again at once: the story gets the new line without pressing Re-read', async t => {
    const { host, earlier } = await chat(t);
    assert.deepEqual(names(host), ['Torch']);
    await host.st.editMessage(earlier, 'Found.\n<Changes>\n+ item Torch | qty: 2\n+ item Rope\n</Changes>');
    await until(() => names(host).includes('Rope'));
    assert.ok(names(host).includes('Rope'), 'the edited block reached the story');
    assert.ok(!host.ctx.chat[earlier].mes.includes('<Changes>'), 'the block was read and hidden');
});

test('a story text edit that leaves the change block alone does not read the reply again', async t => {
    const { host, earlier } = await chat(t);
    const edited = 'Found it at dawn, in the rain.\n<Changes>\n+ item Torch | qty: 2\n</Changes>';
    await host.st.editMessage(earlier, edited);
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(host.ctx.chat[earlier].mes, edited, 'the reply is not hidden: no Re-read ran');
    assert.deepEqual(names(host), ['Torch']);
});

test('an earlier reply\'s block edit recomputes the later state: the head after the Re-read is the one a rebuild gives', async t => {
    const { host, earlier } = await chat(t);
    await host.st.editMessage(earlier, 'Found.\n<Changes>\n+ item Torch | qty: 2\n+ item Rope\n</Changes>');
    await until(() => names(host).includes('Rope'));
    assert.ok(names(host).includes('Rope'), 'the later state holds the edited block\'s line');
    const live = plain(host.head());
    host.store.rebuild();
    assert.deepEqual(plain(host.head()), live, 'replay == live');
});

test('after an automatic Re-read, a manual Re-read changes nothing, and a reload shows the same state', async t => {
    const { host, earlier } = await chat(t);
    await host.st.editMessage(earlier, 'Found.\n<Changes>\n+ item Torch | qty: 2\n+ item Rope\n</Changes>');
    await until(() => names(host).includes('Rope'));
    assert.ok(names(host).includes('Rope'));
    const live = plain(host.head());
    const again = await host.sdk.reread(earlier);
    assert.equal(again.ok, true, again.message);
    assert.deepEqual(plain(host.head()), live);
    const loaded = await createHost({ st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
    t.after(() => loaded.close());
    assert.deepEqual(plain(loaded.head()), live, 'a reload reproduces the live state');
});

test('a delete of the reply after the edited one keeps the edit: the earlier reply still holds its read block', async t => {
    const { host, earlier } = await chat(t);
    await host.st.editMessage(earlier, 'Found.\n<Changes>\n+ item Torch | qty: 2\n+ item Rope\n</Changes>');
    await until(() => names(host).includes('Rope'));
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.ok(names(host).includes('Rope'));
    const live = plain(host.head());
    host.store.rebuild();
    assert.deepEqual(plain(host.head()), live);
});

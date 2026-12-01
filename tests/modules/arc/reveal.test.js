// Behind the scenes, hidden until revealed (per chat, remembered in the browser): the reveal choice and the
// queries that leave the hidden threads out; the story's prompt still gets all of it.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createFakeModel, createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createArcController } from '../../../modules/arc/index.js';
import { browserStore, createReveal } from '../../../modules/director/screens/index.js';

const said = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const PLAN = '<plan>\nARC: The Drowned Bell — the old bell rings\nBEAT: Bell Rings — it tolls\nBEAT: Diver Missing — gone\nSECRET: Bell Curse — ashes\n</plan>';

async function setUp({ settings = {}, script = [PLAN] } = {}) {
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ callModel: createFakeModel(script), modules: [module], settings: { modules: { 'story-director': settings } } });
    const memory = new Map();
    const storage = { getItem: key => (memory.has(key) ? memory.get(key) : null), setItem: (key, value) => memory.set(key, String(value)) };
    const store = browserStore(storage);
    const chat = { id: 'chat-1' };
    const reveal = createReveal({ store, chatId: () => chat.id, settings: () => host.sdk.settings('story-director') });
    const arc = createArcController({ sdk: () => host.sdk, chat: () => host.ctx.chat, chatId: () => chat.id, store, reveal, notify: () => {} });
    await host.send('Hello.', said('The harbour.', [
        '~ time June 3, 1200, 08:00 am', '+ hook Lost Net — find the net | giver: Tom | goal: Find the net',
        '+ agenda Smuggler Vane — moving crates | now: the docks | then: meet the reeve | on: June 3, 1200, 10:00 am',
        '+ clock Raid — bandits come | due: June 3, 1200, 09:00 am', '+ secret Reeve Bought — paid off',
        '+ event Harvest Fair — the fair | on: June 4, 1200',
    ]));
    return { host, arc, reveal, store, storage, chat };
}

test('behind the scenes: hidden until revealed per chat and remembered; the setting off shows it; the story is told all of it', async t => {
    t.mock.method(console, 'warn', () => {});
    const { host, reveal, store, chat } = await setUp();
    const value = host.sdk.query('director.behind');
    assert.deepEqual(value.kinds.map(group => group.kind), ['agenda', 'clock', 'secret']);
    assert.deepEqual(value.kinds.find(group => group.kind === 'secret').open[0], { id: value.kinds.at(-1).open[0].id, key: 'Reeve Bought', summary: '', fields: {}, ended: null }, 'a secret by its name alone');
    assert.equal(reveal.hidden(), true);
    reveal.set(true);
    assert.equal(reveal.hidden(), false);
    // Remembered for this chat (a new page reads it back), not for another.
    assert.equal(createReveal({ store, chatId: () => 'chat-1', settings: () => ({}) }).revealed(), true);
    chat.id = 'chat-2';
    assert.equal(reveal.hidden(), true, 'another chat is still hidden');
    chat.id = 'chat-1';
    reveal.set(false);
    assert.equal(reveal.hidden(), true);
    // The setting off: always shown.
    host.settings.set('story-director', 'screens.hideBehind', false);
    assert.equal(reveal.hidden(), false);
    // The story is told all of it, hidden or not.
    await host.send('On.', said('Gulls.'));
    const tail = host.st.promptLog.filter(entry => entry.key === 'story_suite_tail_1' && entry.value).at(-1).value;
    assert.match(tail, /Smuggler Vane/);
    host.close();
});

test('the status card names no agenda, beat or clock while hidden; the Director screen\'s problems split the same way', async t => {
    t.mock.method(console, 'warn', () => {});
    const { host } = await setUp();
    assert.equal(host.sdk.query('director.next', { shown: true }).key, 'Harvest Fair');
    assert.equal(host.sdk.query('director.next').key, 'Raid', 'other callers get every thread as before');
    host.settings.set('story-director', 'screens.hideBehind', false);
    assert.equal(host.sdk.query('director.next', { shown: true }).key, 'Raid');
    // A problem about an agenda is behind the scenes; one about a quest is not.
    await host.send('Hm.', said('Odd.', ['+ agenda Smuggler Vane — again | qty: 3', '+ hook Lost Net — again | qty: 2']));
    const behind = host.sdk.query('director.problems', { behind: true }).map(problem => problem.text);
    const open = host.sdk.query('director.problems', { behind: false }).map(problem => problem.text);
    assert.ok(behind.length && behind.every(text => !/Lost Net/.test(text)));
    assert.ok(open.some(text => /qty/.test(text)) && open.every(text => !/Smuggler/.test(text)));
    assert.equal(host.sdk.query('director.problems').length, behind.length + open.length);
    assert.deepEqual(host.sdk.query('director.behind').problems.map(problem => problem.text), behind);
    host.close();
});

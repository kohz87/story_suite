// What the greeting's start line gives, on a host: the skills and things are there from the first reply, once, whatever is swiped, deleted or reloaded.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createModule } from '../../../../modules/director/module.js';
import { checksModule } from '../../../../modules/checks/module.js';
import { skillsModule } from '../../../../modules/skills/module.js';
import { createHost } from '../../../../testkit/index.js';
import { PROSE, codes, greetingOf, lined, pack, receipts, reply, say } from './start.helpers.js';

const LINE = '<!-- ~ start 599-10-01 07:00 | place: Hulkrow | money: 0 | skill: Stillcut (Adept): draws and cuts in one motion | item: Old dagger (equipped): found in your hand | item: Iron nails x3 -->';
const TYPES = ['skills.start', 'inventory.startItems'];
const skills = h => h.sdk.query('skills.list', {}).map(row => [row.name, row.rankName, row.description]);
const bag = h => { const { stacks, defs } = h.head().domains.inventory; return Object.values(stacks).map(stack => [defs[stack.def].name, stack.qty, stack.equipped !== null, defs[stack.def].desc ?? '']).sort(([a], [b]) => a.localeCompare(b)); };
const SKILLS = [['Stillcut', 'Adept', 'draws and cuts in one motion']];
const BAG = [['Iron nails', 3, false, ''], ['Old dagger', 1, true, 'found in your hand']];

async function open(greetings = [lined(LINE)], chat = null) {
    const h = await createHost({ modules: [createModule(), checksModule, skillsModule] });
    assert.equal((await h.packs.packs.install(pack(), { origin: 'pack.json' })).ok, true);
    await h.st.loadChat(chat ?? [greetingOf(...greetings)]);
    return h;
}
// The state is the same built again, and in a fresh host that loads the chat.
async function sound(h, label) {
    const live = JSON.stringify(h.head().domains);
    assert.deepEqual(h.store.problems(), [], label);
    h.store.rebuild();
    assert.equal(JSON.stringify(h.head().domains), live, `${label}: rebuild`);
    const again = await open([], structuredClone(h.ctx.chat));
    assert.equal(JSON.stringify(again.head().domains), live, `${label}: reload`);
    again.close();
}

test('the skills and things of the line are there for the first prompt, and nothing before it', async () => {
    const h = await open();
    // (the test host's context is small: room for the whole note)
    h.settings.set(null, 'contextShare', 80);
    assert.deepEqual([skills(h), bag(h)], [[], []]);
    await say(h);
    assert.deepEqual(codes(h), []);
    assert.deepEqual([skills(h), bag(h)], [SKILLS, BAG]);
    const sent = h.st.requests.at(-1).chat.map(message => message.content).join('\n');
    assert.match(sent, /^\[Story Director · [^\]\n]*October 1, 599, 07:00 am · Hulkrow\]$/m, 'the date, with nothing else for the Director to tell');
    for (const word of ['Stillcut', 'Old dagger']) assert.ok(sent.includes(word), word);
    assert.ok(!sent.includes('~ start'), 'the line itself is hidden');
    await sound(h, 'first reply');
    h.close();
});

test('swipe, Re-read, deletes and another greeting: given once, and only with their greeting', async () => {
    const h = await open([lined(LINE), PROSE]);
    await say(h, ['- item Iron nails']);
    const once = label => { for (const type of TYPES) assert.equal(receipts(h, type).length, 1, `${label} ${type}`); assert.deepEqual(skills(h), SKILLS, label); };
    assert.equal(bag(h)[0][1], 2);
    await h.swipe(reply('Again.'));
    once('swipe');
    assert.deepEqual(bag(h), BAG);
    assert.equal((await h.sdk.reread(2)).ok, true);
    once('Re-read');
    await sound(h, 'swiped');
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    once('first reply deleted');
    await say(h);
    once('sent again');
    assert.deepEqual(bag(h), BAG);
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    await h.st.swipeTo(0, 1);
    assert.deepEqual([skills(h), bag(h)], [[], []], 'another greeting gives nothing');
    await h.st.swipeTo(0, 0);
    once('swiped back');
    await sound(h, 'after the deletes');
    h.close();
});

test('what the reader has by that name already stays as it is', async () => {
    const h = await open();
    assert.equal((await h.sdk.command('skills.apply', { write: 'wr_aaaaaaaa', skills: [{ name: 'stillcut', rank: 'Expert', description: 'mine' }] })).ok, true);
    assert.equal((await h.sdk.command('inventory.add', { name: 'Iron nails', qty: 9 })).ok, true);
    await say(h);
    assert.deepEqual(skills(h), [['stillcut', 'Expert', 'mine']]);
    assert.deepEqual(bag(h).map(([name, qty]) => [name, qty]), [['Iron nails', 9], ['Old dagger', 1]]);
    await sound(h, 'own things');
    h.close();
});

test('both commands are the chatStart step\'s alone', async () => {
    const h = await open([PROSE]);
    for (const [type, payload] of [[TYPES[0], { skills: [{ name: 'A' }] }], [TYPES[1], { items: [{ name: 'A' }] }]]) {
        for (const out of [await h.sdk.command(type, payload), await h.bus.command(type, payload, { cause: 'system' }), await h.bus.command(type, payload, { cause: 'story', chatStart: true })]) assert.deepEqual([out.ok, out.code], [false, 'REFUSED'], type);
    }
    h.close();
});

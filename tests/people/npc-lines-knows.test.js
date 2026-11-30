// `+ npc Name | role | look | knows: A, B, C` (rule mark `stubKnows`): a new person's trained skills, stored as abilities "known when met". On the new person
// only; a reply with no mark reads the part as before (words of the look). Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { readStub } from '../../modules/people/meters/npc-lines-parts/stub.js';
import { mergeScanResult } from '../../modules/people/core/core.js';
import { textRpgModule } from '../../examples/text-rpg/src/module.js';
import { BUY, SKILLS, tries } from '../../examples/text-rpg/tests/helpers/host.js';

const people = s => s.host.head().domains.people;
const marta = s => people(s).npcs.npc_marta;
const known = (...names) => names.map(name => ({ name, description: 'known when met' }));
const read = (rest, marked = true) => readStub({ name: 'Brakka', raw: `+ npc Brakka | ${rest}` }, { marked });
const snap = s => JSON.stringify(people(s));
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const LINE = '+ npc Marta | old trapper | grey braid | knows: Tracking, Snares';

test('the knows: part names one to three abilities and is no part of the role or the look', () => {
    assert.deepEqual(read('old trapper | grey braid | knows: Tracking').knows, known('Tracking'));
    const three = read('old trapper | grey braid, two fingers missing | knows: Tracking, Snares, Skinning');
    assert.deepEqual([three.role, three.look, three.problems], ['old trapper', 'grey braid, two fingers missing', []]);
    assert.deepEqual(three.knows, known('Tracking', 'Snares', 'Skinning'));
    const noLook = read('old trapper | Knows : Tracking');
    assert.deepEqual([noLook.role, noLook.look, noLook.knows], ['old trapper', '', known('Tracking')]);
    const noRole = read('knows: Tracking | grey braid');
    assert.deepEqual([noRole.role, noRole.look, noRole.knows], ['', 'grey braid', known('Tracking')]);
    const withMemory = read('old trapper | grey braid | knows: Tracking | memory: you met at the ford');
    assert.deepEqual([withMemory.look, withMemory.memory, withMemory.knows], ['grey braid', 'you met at the ford', known('Tracking')]);
});

test('more than three keeps the first three with a note; blanks, repeats and empty words name nothing', () => {
    const four = read('old trapper | grey braid | knows: Tracking, Snares, Skinning, Fletching');
    assert.deepEqual(four.knows, known('Tracking', 'Snares', 'Skinning'));
    assert.deepEqual(four.problems, ['Brakka: knows: takes at most three abilities; the first three were kept.']);
    for (const text of ['knows:', 'knows: , ,', 'knows: none', 'knows: Unknown.', 'knows: N/A']) {
        const out = read(`old trapper | grey braid | ${text}`);
        assert.deepEqual([Object.hasOwn(out, 'knows'), out.look, out.problems], [false, 'grey braid', []], text);
    }
    const repeats = read('old trapper | knows: Tracking,, tracking ,  Snares , none, Skinning');
    assert.deepEqual([repeats.knows, repeats.problems], [known('Tracking', 'Snares', 'Skinning'), []]);
});

test('odd names are cleaned like other ability names: spaces folded, cut at 60, a dash stays in the name', () => {
    const out = read(`old trapper | knows:   Net   mending , Bow — long and short, ${'x'.repeat(80)}`);
    assert.deepEqual(out.knows.map(entry => entry.name), ['Net mending', 'Bow — long and short', 'x'.repeat(60)]);
    assert.ok(out.knows.every(entry => entry.description === 'known when met'));
});

test('without the mark the part reads as before: words of the look, no abilities', () => {
    const out = read('old trapper | grey braid | knows: Tracking', false);
    assert.deepEqual([out.look, Object.hasOwn(out, 'knows')], ['grey braid; knows: Tracking', false]);
});

test('a first + npc gives the new person the abilities; one with no knows: has no abilities key', async () => {
    const s = await suite({ lines: true });
    await s.say([LINE, '+ npc Dov | ferryman']);
    assert.deepEqual(marta(s).abilities, known('Tracking', 'Snares'));
    assert.equal(marta(s).appearance, 'grey braid');
    assert.equal(Object.hasOwn(people(s).npcs.npc_dov, 'abilities'), false);
    same(s, 'rebuild equals live');
    // The fill-in of the new person writes the rest of the dossier; the abilities stay.
    const scan = { npcs: [{ id: 'npc_marta', name: 'Marta', background: 'She has run the north line for years.', sameIndividual: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] };
    const [filled] = mergeScanResult({ npcs: [structuredClone(marta(s))], candidates: [], turn: 4 }, scan, { turn: 5 }).state.npcs;
    assert.equal(filled.background, 'She has run the north line for years.');
    assert.deepEqual(filled.abilities, known('Tracking', 'Snares'));
});

test('an existing person never takes abilities from + npc', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Marta | clerk']);
    await quiet(() => s.say([LINE, '+ npc Oren | trapper | knows: Tracking']));
    assert.equal(Object.hasOwn(marta(s), 'abilities'), false);
    assert.equal(Object.hasOwn(people(s).npcs.npc_oren, 'abilities'), false);
    same(s, 'rebuild equals live');
});

test('a reply with no mark ignores knows:, and its Re-read does the same', async () => {
    const s = await suite({ lines: true });
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = () => { throw new Error('an older reply'); };
    const at = await quiet(() => s.say([LINE]));
    s.host.store.setRuleMarks = setRuleMarks;
    await s.host.turn.onChatChanged();   // (a chat opened again: its replies gain no new rule)
    assert.equal(Object.hasOwn(marta(s), 'abilities'), false);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(Object.hasOwn(marta(s), 'abilities'), false);
    same(s, 'rebuild equals live');
});

test('replay equals live through a swipe, a swipe back, a Re-read, a middle delete and a rewind', async () => {
    const s = await suite({ lines: true });
    const at = await s.say([LINE]);
    const live = snap(s);
    await s.swipe(['+ npc Dov | ferryman | knows: Rowing']);
    assert.equal(marta(s), undefined);
    assert.deepEqual(people(s).npcs.npc_dov.abilities, known('Rowing'));
    same(s, 'swipe');
    await s.host.st.swipeTo(at, 0);
    assert.equal(snap(s), live);
    same(s, 'swipe back');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.deepEqual(marta(s).abilities, known('Tracking', 'Snares'), 'a Re-read gives them once');
    same(s, 'Re-read');
    await s.say(['~ npc Marta | learns: Skinning — a winter of pelts']);
    await s.say(['+ npc Dov | ferryman']);
    await quiet(async () => { await s.host.st.deleteMessage(at + 2); await s.host.st.deleteMessage(at + 1); });
    assert.deepEqual(marta(s).abilities, known('Tracking', 'Snares'), 'the deleted reply takes only what it taught');
    same(s, 'middle delete');
    const head = s.host.store.headIndex();
    await quiet(async () => {
        for (let index = head; index >= at - 1; index -= 1) await s.host.st.deleteMessage(index);
    });
    assert.equal(marta(s), undefined);
    same(s, 'rewind');
});

test('Text RPG: a companion the story made with knows: Tracking gets +2 on a "tracking" roll, the same after a rebuild', async () => {
    let host = null;
    const sdk = Object.fromEntries(['feature', 'settings', 'command', 'query'].map(name => [name, (...args) => host.sdk[name](...args)]));
    const s = await suite({ lines: true, records: {}, modules: [textRpgModule(sdk)], features: { 'text-rpg.on': true } });
    host = s.host;
    assert.equal((await host.sdk.command('textRpg.create', { name: 'Astra', stats: BUY, skills: SKILLS })).ok, true);
    await s.say(['+ npc Marta | old trapper | grey braid | knows: Tracking']);
    await s.say(['+ companion Marta | level: 3 | strengths: cooking']);
    await s.say(['? try Marta | tracking | ordinary', '? try Marta | juggling | ordinary']);
    assert.deepEqual(tries(host).map(receipt => receipt.data.bonus), [2, 0]);
    const live = JSON.stringify(host.head().domains.textRpg);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.textRpg), live);
});

// A `~ npc Name | look:` line naming no body trait the split knows and nothing worn (a creature) is their Look (rule mark lookBodyless; owner, 7 Dec:
// a thunderbird's look went to Wears and blanked the Look). A reply without the mark reads it as before. Replay equals live. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const OLD = 'Owl-sized violet stormbird fledgling with new wing-quills.';
const GROWN = 'Waist-high dark-violet stormbird juvenile with a six-foot wingspan, heavy black talons, and crackling purple crest-plumes.';
const pell = () => ({ id: 'npc_pell', name: 'Pell', aliases: [], present: true, overallAppearance: OLD, appearance: OLD, appearanceModelVersion: 2,
    appearanceForms: [], memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {} });
const him = s => s.host.head().domains.people.npcs.npc_pell;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = () => suite({ lines: true, records: { ...dossiers(), npc_pell: pell() } });

test('a creature look with no trait word and nothing worn is the Look', async () => {
    const s = await begin();
    await s.say([`~ npc Pell | look: ${GROWN}`]);
    assert.equal(him(s).overallAppearance, GROWN);
    assert.equal(him(s).appearance, GROWN);
    same(s);
});

test('a look naming clothes still splits as before', async () => {
    const s = await begin();
    await s.say(['~ npc Pell | look: Waist-high dark-violet stormbird wearing a tiny brass harness']);
    assert.match(him(s).appearance, /harness/);
    same(s);
});

test('a creature look wrapped in something is not taken whole as the Look', async () => {
    const s = await begin();
    await s.say(['~ npc Pell | look: Waist-high violet stormbird wrapped in a woollen blanket']);
    assert.doesNotMatch(him(s).overallAppearance || '', /blanket/);
    await s.say(['~ npc Pell | look: Wrapped in a woollen blanket, a waist-high violet stormbird']);
    assert.doesNotMatch(him(s).overallAppearance || '', /blanket/);
    same(s);
});

test('without lookBodyless the line goes to Wears and blanks the Look, as before, live and on Re-read', async () => {
    const s = await begin();
    const restore = unmarked(s.host, 'lookBodyless');
    const at = await s.say([`~ npc Pell | look: ${GROWN}`]);
    restore();
    assert.deepEqual([him(s).overallAppearance || '', him(s).appearance], ['', GROWN]);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(him(s).overallAppearance || '', '');
    same(s);
});

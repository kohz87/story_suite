// A `~ npc Name | look:` line that is a different body's form look (rule mark formKeepsWear; owner, 5 Dec: the form look overwrote Wears): it
// changes that form only. A reply without the mark writes it to Wears too, as before. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const WEARS = 'a russet wool tunic';
const DRAGON = 'Five-foot coiling azure serpentine dragon with scales gleaming hard as river-slate.';
const GROWN = 'Seven-foot coiling azure serpentine dragon, scales gleaming.';
const ys = () => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, overallAppearance: 'Small thirteen-year-old girl, hip-length river-azure hair', appearance: WEARS, appearanceModelVersion: 2,
    currentForm: 'Azure Dragon', appearanceForms: [{ name: 'Azure Dragon', appearance: DRAGON, body: 'own' }], memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {} });
const her = s => s.host.head().domains.people.npcs.npc_ys;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = () => suite({ lines: true, records: { ...dossiers(), npc_ys: ys() } });

// (the host's marks without lookBase take the lookForm branch)
for (const [branch, without] of [['lookBase', []], ['lookForm alone', ['lookBase']]]) {
    test(`${branch}: a form look leaves Wears and the Look as they were`, async () => {
        const s = await begin();
        const restores = without.map(name => unmarked(s.host, name));
        await s.say([`~ npc Ys | look: ${GROWN}`]);
        restores.reverse().forEach(restore => restore());
        assert.equal(her(s).appearanceForms[0].appearance, GROWN);
        assert.equal(her(s).appearance, WEARS, 'Wears is not overwritten');
        assert.equal(her(s).overallAppearance, 'Small thirteen-year-old girl, hip-length river-azure hair');
        same(s);
    });

    test(`${branch}: without formKeepsWear the line is written to Wears too, as before, live and on Re-read`, async () => {
        const s = await begin();
        const restores = [...without, 'formKeepsWear'].map(name => unmarked(s.host, name));
        const at = await s.say([`~ npc Ys | look: ${GROWN}`]);
        restores.reverse().forEach(restore => restore());
        assert.deepEqual([her(s).appearance, her(s).appearanceForms[0].appearance], [GROWN, GROWN]);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.equal(her(s).appearance, GROWN);
        same(s);
    });
}

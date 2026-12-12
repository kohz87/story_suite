// What a `~ npc Name | look:` line keeps of the body it does not restate (rule mark keepsBody; appearance/keep-body.js): a clothes-only line swaps the
// outfit, a partly restated one keeps what it leaves out, growth or another age is the whole look. Forms and the Look alike. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { bodyOf, keptFormLook } from '../../modules/people/appearance/keep-body.js';

const BODY = 'Young woman of about eighteen, medium height, slim waist, broad hips, oval face, amber eyes, copper hair to her waist';
const HELD = `${BODY}; a blue wool dress with a torn collar`;
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const pim = extra => ({ id: 'npc_pim', name: 'Pim', aliases: [], present: true, apparentAge: '~18', overallAppearance: 'Hound-sized moss-green drakeling', appearance: HELD, appearanceModelVersion: 2,
    appearanceForms: [{ name: 'Human twin', appearance: HELD, body: 'own' }], currentForm: 'Human twin', memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_pim;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = extra => suite({ lines: true, records: { ...dossiers(), npc_pim: pim(extra) } });
const PLAIN = { appearanceForms: [], currentForm: '', overallAppearance: 'Tall woman, lean build, copper hair, grey eyes', appearance: 'a blue wool dress' };

test('a line of clothes or passing states keeps the whole body and swaps the outfit', () => {
    for (const line of ['Wearing a brown canvas mantle', 'In a grey smock', 'In a heavier wool cloak', 'No longer bleeding, in a clean white gown', 'A bandage around her chest, linen shirt', 'Blood on her face, a torn blue dress', 'A white silk kimono']) {
        assert.equal(keptFormLook(HELD, line), `${BODY}; ${line}`);
    }
    assert.equal(keptFormLook(HELD, 'Young woman in a red gown'), `${BODY}; in a red gown`);
    assert.match(keptFormLook('A sleek fox the size of a pony with ember-red fur.', 'wearing a tiny brass harness'), /sleek fox.*ember-red fur.*harness/i);
    let look = HELD;
    for (const line of ['Blood on her face, a torn red gown', 'copper hair tied back, a green gown', 'Her hands shaking, a brown coat', 'Wearing a white robe']) look = keptFormLook(look, line);
    assert.equal(look, `${BODY}; Wearing a white robe`, 'nothing passing piles up');
});

test('a line that says part of the body changes that part only; a scar or a lost arm is added', () => {
    const cut = keptFormLook(HELD, 'Young woman in a grey cloak, cropped black hair');
    assert.doesNotMatch(cut, /copper|blue wool/);
    assert.match(cut, /slim waist, broad hips.*amber eyes.*cropped black hair; in a grey cloak/);
    assert.doesNotMatch(keptFormLook(HELD, 'Head shaved bald, a grey robe'), /copper/);
    assert.match(keptFormLook(keptFormLook(HELD, 'Left arm lost at the elbow, a linen shirt'), 'In a wool coat'), /Left arm lost at the elbow; In a wool coat$/);
    assert.match(keptFormLook('Pony-sized dragon, blue scales, slit eyes', 'Scales dulled with ash'), /^Pony-sized dragon, blue scales, slit eyes; Scales dulled with ash$/);
});

test('clothes first, or "naked", never hides the body', () => {
    assert.equal(bodyOf('Young woman in a blue dress, broad hips, copper hair'), 'Young woman, broad hips, copper hair');
    assert.equal(bodyOf('Naked young woman, copper hair'), 'Copper hair');
});

test('growth, another age or another apparent age is the whole look', () => {
    for (const line of ['Taller now, in a red gown', 'Grown into a woman, in a red gown', 'Woman of about thirty in a red gown']) assert.equal(keptFormLook(HELD, line), line);
    assert.equal(keptFormLook(HELD, 'In a red gown', { aged: true }), 'In a red gown');
});

test('in a form the line changes the outfit and keeps the form\'s body; live, Re-read and rebuild agree', async () => {
    const s = await begin();
    const at = await s.say(['~ npc Pim | look: Wearing a brown canvas mantle']);
    assert.equal(her(s).appearanceForms[0].appearance, `${BODY}; Wearing a brown canvas mantle`);
    assert.equal(her(s).overallAppearance, 'Hound-sized moss-green drakeling');
    const live = JSON.stringify(her(s));
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(her(s)), live);
    await s.say(['~ npc Pim | form: own']);
    await s.say(['~ npc Pim | form: Human twin | look: Wearing a green shawl']);
    assert.equal(her(s).appearanceForms[0].appearance, `${BODY}; Wearing a green shawl`, 'the same when the line names the form');
    await s.say(['~ npc Pim | look: In a red gown | looks: ~25']);
    assert.equal(her(s).appearanceForms[0].appearance, 'In a red gown', 'another apparent age: the whole look');
    same(s);
});

test('in no form a clothes-only line keeps the Look; one that names a trait keeps the others', async () => {
    const s = await begin(PLAIN);
    await s.say(['~ npc Pim | look: Wearing a brown canvas mantle']);
    assert.deepEqual([her(s).overallAppearance, her(s).appearance], [PLAIN.overallAppearance, 'Wearing a brown canvas mantle']);
    await s.say(['~ npc Pim | look: Cropped black hair, a red gown']);
    assert.match(her(s).overallAppearance, /lean build/);
    assert.match(her(s).overallAppearance, /Cropped black hair/i);
    assert.doesNotMatch(her(s).overallAppearance, /copper|gown/);
    same(s);
});

test('without keepsBody the line is the whole look, as before', async () => {
    for (const [extra, read, want] of [[{}, p => p.appearanceForms[0].appearance, 'Wearing a brown canvas mantle'], [PLAIN, p => p.overallAppearance || '', '']]) {
        const s = await begin(extra);
        const restore = unmarked(s.host, 'keepsBody');
        await s.say(['~ npc Pim | look: Wearing a brown canvas mantle']);
        restore();
        assert.equal(read(her(s)), want);
        same(s);
    }
});

test('a Look longer than a line, someone met by "+ npc" and a pack person keep their body, and the rest of the line is stored', async () => {
    const long = `${PLAIN.overallAppearance}, ${'a fine pale scar along the jaw and a small mark below it, '.repeat(6).trim().replace(/,$/, '')}`;
    assert.ok(long.length > 300);
    const s = await begin({ ...PLAIN, overallAppearance: long });
    await s.say(['~ npc Pim | goal: find the mill | look: Wearing a brown canvas mantle']);
    assert.deepEqual([her(s).goal, her(s).overallAppearance, her(s).appearance], ['find the mill', long, 'Wearing a brown canvas mantle']);
    await s.say(['~ npc Pim | goal: rest | look: Cropped black hair, a red gown']);
    assert.equal(her(s).goal, 'rest');
    assert.match(her(s).overallAppearance, /lean build.*Cropped black hair/i);
    same(s);
    const met = await begin({ ...PLAIN, overallAppearance: '', appearance: 'Tall woman, lean build, copper hair, in a blue wool dress' });
    await met.say(['~ npc Pim | look: Wearing a brown canvas mantle']);
    assert.deepEqual([her(met).overallAppearance, her(met).appearance], ['Tall woman, lean build, copper hair', 'Wearing a brown canvas mantle']);
    const first = { overallAppearance: PLAIN.overallAppearance, appearance: PLAIN.appearance };
    const cast = await begin({ ...PLAIN, castFrom: { pack: 'made-up', first } });
    await cast.say(['~ npc Pim | look: Cropped black hair, a red gown']);
    assert.match(her(cast).overallAppearance, /lean build.*Cropped black hair/i);
    same(cast);
});

// What a `~ npc Name | look:` line keeps of the body it does not restate (rule mark keepsBody; appearance/keep-body.js): a clothes-only line swaps the
// outfit, a partly restated one keeps what it leaves out, growth or another age is the whole look. Forms and the Look alike. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { clothesOnly, keepBody } from '../../modules/people/appearance/keep-body.js';

const BODY = 'Young woman of about eighteen, medium height, slim waist, broad hips, oval face, amber eyes, copper hair to her waist';
const HELD = `${BODY}; a blue wool dress with a torn collar`;
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const pim = extra => ({ id: 'npc_pim', name: 'Pim', aliases: [], present: true, apparentAge: '~18', overallAppearance: 'Hound-sized moss-green drakeling', appearance: HELD, appearanceModelVersion: 2,
    appearanceForms: [{ name: 'Human twin', appearance: HELD, body: 'own' }], currentForm: 'Human twin', memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_pim;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = extra => suite({ lines: true, records: { ...dossiers(), npc_pim: pim(extra) } });
const PLAIN = { appearanceForms: [], currentForm: '', overallAppearance: 'Tall woman, lean build, copper hair, grey eyes', appearance: 'a blue wool dress' };

test('clothes-only lines are told from body lines', () => {
    for (const line of ['Wearing a brown canvas mantle and stolen boots', 'In a grey smock', 'Young woman in a red gown', 'wearing a tiny brass harness']) assert.equal(clothesOnly(line), true, line);
    for (const line of ['copper hair tied back, a torn blue dress', 'A sleek fox', 'Tall woman in a red gown', '']) assert.equal(clothesOnly(line), false, line);
});

test('a clothes-only line keeps the whole body and swaps the outfit', () => {
    assert.equal(keepBody(HELD, 'Wearing a brown canvas mantle'), `${BODY}; Wearing a brown canvas mantle`);
    assert.equal(keepBody(HELD, 'Young woman in a red gown'), `${BODY}; in a red gown`);
    assert.match(keepBody('A sleek fox the size of a pony with ember-red fur.', 'wearing a tiny brass harness'), /sleek fox.*ember-red fur.*harness/i);
});

test('a partly restated look keeps what it leaves out, the figure too, and neither the old clothes nor "naked"', () => {
    const got = keepBody('Naked young woman with slim waist, broad hips, waist-length copper hair, and amber eyes', 'Young woman in a blue wool dress, waist-length copper hair, amber eyes');
    assert.match(got, /slim waist/i);
    assert.match(got, /broad hips/i);
    assert.doesNotMatch(got, /naked/i);
    assert.equal(got.match(/copper hair/g).length, 1);
    const cut = keepBody(HELD, 'Young woman in a grey cloak, cropped black hair');
    assert.doesNotMatch(cut, /copper|blue wool/);
    assert.match(cut, /amber eyes/);
});

test('growth, another age or another apparent age is the whole look', () => {
    for (const line of ['Taller now, in a red gown', 'Woman of about thirty in a red gown']) assert.equal(keepBody(HELD, line), line);
    assert.equal(keepBody(HELD, 'In a red gown', { aged: true }), 'In a red gown');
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
    assert.match(her(s).overallAppearance, /Cropped black hair/);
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

// What a `~ npc Name | look:` line keeps of the body it does not restate (rule mark keepsBody; appearance/keep-body.js): a clothes-only line swaps the
// outfit, a partly restated one keeps what it leaves out, growth or another age is the whole look. Forms and the Look alike. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { keepBody, keptFormLook, splitBody } from '../../modules/people/appearance/keep-body.js';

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
    assert.deepEqual(splitBody('Young woman in a blue dress, broad hips, copper hair'), { body: 'Young woman, broad hips, copper hair', rest: 'in a blue dress' });
    assert.equal(splitBody('Young woman in a blue dress with copper hair and amber eyes').body, 'Young woman, copper hair, amber eyes');
    assert.deepEqual(splitBody('Naked young woman, copper hair'), { body: 'Young woman, copper hair', rest: 'Naked' });
    assert.equal(splitBody('Black wolf with velvet fur, hooded eyes, a harness').body, 'Black wolf, velvet fur, hooded eyes');
});

test('a part that shares its words with another, or with what they are, is changed alone', () => {
    const own = (held, line) => keepBody(held, line, { own: true }).body;
    assert.equal(own('Tall woman, pale grey eyes and silver-gold hair, long legs', 'Cropped black hair, a red gown'), 'Tall woman, pale grey eyes, long legs, Cropped black hair');
    assert.equal(own('Tall woman, pale grey eyes and silver-gold hair, long legs', 'Violet eyes'), 'Tall woman, silver-gold hair, long legs, Violet eyes');
    assert.equal(own('Tall copper-haired woman with green eyes', 'Cropped black hair, a red gown'), 'Tall woman, green eyes, Cropped black hair');
    assert.equal(own('Tall man, an old burn scar on his left cheek, a thin scar on his chin', 'A fresh scar across his left cheek'), 'Tall man, a thin scar on his chin, A fresh scar across his left cheek');
    assert.equal(splitBody('A hooded cobra the length of a man, black scales').rest, '');
});

test('a broken limb is passing, and a healed part clears its loss', () => {
    const man = 'Young man, broad shoulders, grey eyes';
    const after = lines => lines.reduce((look, line) => keptFormLook(look, line), man);
    assert.equal(after(['Left arm broken, a linen shirt', 'In a wool coat']), `${man}; In a wool coat`);
    assert.equal(after(['Nose broken, a linen shirt', 'His nose healed, a linen shirt', 'In a wool coat']), `${man}; In a wool coat`);
    assert.equal(after(['Left arm lost at the elbow', 'Left arm regrown', 'In a wool coat']), `${man}; In a wool coat`);
    assert.equal(after(['Left arm lost at the elbow', 'In a wool coat']), `${man}, Left arm lost at the elbow; In a wool coat`);
});

test('what the figure does or suffers now never takes its place; a word of shape does', () => {
    const figure = 'Tall woman, full heavy chest, slim waist, broad hips, oval face, strong hands, long legs';
    for (const line of ['Chest heaving, a red gown', 'A cut across her chest', 'Chest bare', 'A hand on her hip, a red gown', 'A grim face', 'Limping on her right leg']) {
        assert.equal(keptFormLook(keptFormLook(figure, line), 'In a grey robe'), `${figure}; In a grey robe`, line);
        assert.equal(keepBody(figure, line, { own: true }).changed, false, line);
    }
    assert.match(keptFormLook(figure, 'Narrow hips, a red gown'), /^Tall woman, full heavy chest, slim waist, oval face, strong hands, long legs, Narrow hips; a red gown$/);
    assert.match(keptFormLook(keptFormLook('A red dragon, broad wings', 'Left wing torn off'), 'Wearing a harness'), /Left wing torn off; Wearing a harness$/);
    assert.doesNotMatch(keptFormLook('Tall man, full black beard', 'Clean-shaven, a coat'), /black beard/);
});

test('the same part told again and again does not pile up', () => {
    const after = (held, lines) => lines.reduce((look, line) => keptFormLook(look, line), held);
    assert.equal(after(HELD, ['copper hair in a braid, a red gown', 'copper hair in a loose bun, a coat', 'amber eyes half shut, a coat', 'Wearing a coat']), `${BODY}; Wearing a coat`);
    assert.equal(after('Tall man, black hair', ['A fresh scar across his left cheek, a coat', 'A healing scar across his cheek, a coat', 'A thin white scar down his cheek, a coat']), 'Tall man, black hair, A thin white scar down his cheek; a coat');
    assert.equal(keptFormLook('Young man, black hair', 'Old man, white hair, a robe'), 'Old man, white hair, a robe');
    assert.equal(keptFormLook('Young man, black hair', 'In an aged leather coat'), 'Young man, black hair; In an aged leather coat');
});

test('hair and eyes with their colour are the body, however they are worn; a new colour sticks', () => {
    const plain = 'Stout young woman, long brown hair braided tight, tired grey eyes';
    assert.equal(keptFormLook(plain, 'In a red gown'), `${plain}; In a red gown`);
    const white = keptFormLook('Tall woman, lean build, copper hair, grey eyes', 'Short white hair tied back, a red gown');
    assert.equal(keptFormLook(white, 'In a green cloak'), 'Tall woman, lean build, grey eyes, Short white hair tied back; In a green cloak');
    assert.equal(splitBody('Old man with wool-white hair, stained teeth, a bent back').rest, '');
    assert.equal(splitBody('Grey cat with white socks, green eyes').body, 'Grey cat, green eyes');
});

test('a stored Look is all body: an outfit leaves every word of it, a part said anew takes only that part', async () => {
    const look = 'Human woman, about 155 cm: slight and wiry. Pale from the forge, lamp-soot ground into her knuckles. Long, straight brown hair worn like a veil; a timid smile. Her breath leaves frost';
    const s = await begin({ ...PLAIN, overallAppearance: look });
    await s.say(['~ npc Pim | look: Dark circles under her eyes, a red gown']);
    assert.equal(her(s).overallAppearance, look);
    await s.say(['~ npc Pim | look: Short white hair, a red gown']);
    assert.doesNotMatch(her(s).overallAppearance, /brown hair/);
    assert.match(her(s).overallAppearance, /lamp-soot ground into her knuckles.*a timid smile\. Her breath leaves frost.*Short white hair/);
    same(s);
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

test('"twenty-year-old" is a number of years, not old age: a new outfit keeps the body (rule mark yearsOld)', async () => {
    const LOOK = 'Slender twenty-year-old woman, young face, grey eyes, waist-length copper hair in a braid';
    const YOUNG = LOOK.replace('woman, young face', 'young woman');
    const line = 'Tall slender young woman with copper hair in a braid, wearing a red gown';
    for (const held of [LOOK, YOUNG]) assert.match(keepBody(held, line, { own: true, yearsOld: true }).body, /grey eyes, waist-length copper hair/);
    assert.equal(keepBody('Old man, grey eyes', 'Tall young man in a red coat', { own: true, yearsOld: true }), null, 'old to young is still a whole new look');
    assert.equal(keepBody('Eighty-year-old man, grey eyes', 'Woman of about thirty in a red coat', { own: true, yearsOld: true }), null);
    for (const [marked, eyes] of [[true, true], [false, false]]) {
        const s = await begin({ ...PLAIN, apparentAge: '~20', overallAppearance: YOUNG });
        const restore = marked ? () => {} : unmarked(s.host, 'yearsOld');
        await s.say([`~ npc Pim | look: ${line}`]);
        restore();
        assert.equal(/grey eyes/.test(her(s).overallAppearance), eyes);
        assert.match(her(s).appearance, /red gown/);
        same(s);
    }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { preserveOmittedPhysicalTraits } from '../../modules/people/appearance/appearance-physical.js';
import { carryAgeToForms } from '../../modules/people/appearance/appearance-physical-parts/age-carry.js';

// A Refresh's new look against the stored one (owner, 3 Dec: Ys and Sai grew from thirteen to eighteen, and the Refresh kept "Tall, rangy thirteen-year-old
// girl with hip-length river-azure hair" and "Lean" beside their new looks). A stated age re-describes the age; a changed one drops the outgrown build and height.
const YS_OLD = 'Tall, rangy thirteen-year-old girl with hip-length river-azure hair, gold-slit pupils, drab-green wool kirtle, hooded grey shawl, heavy hose, and roomy hobnailed river-shoes.';
const YS_NEW = 'Eighteen-year-old woman with hip-length river-azure hair, gold-ringed eyes with gold-slit pupils, heavy high-set breasts, narrow ribcage, hand-span waist, and long plush-hipped thighs; wears split scraps of outgrown linen under a tight silver-grey badger-fur cloak.';
const SAI_OLD = 'Lean, long-limbed thirteen-year-old girl with static-crackling storm-violet hair, dressed in a fitting drab-green wool kirtle, hooded grey shawl, heavy hose, and hobnailed river-shoes.';
const SAI_NEW = 'Full-figured eighteen-year-old young woman with static-crackling storm-violet hair, heavy high-set breasts, a narrow waist, and long plush-hipped thighs, wearing split scraps of outgrown linen under a tight fox-pelt fur cloak.';

test('a person who grew keeps nothing of the younger look', () => {
    assert.equal(preserveOmittedPhysicalTraits(YS_OLD, YS_NEW), YS_NEW);
    assert.equal(preserveOmittedPhysicalTraits(SAI_OLD, SAI_NEW), SAI_NEW);
});

test('the same age keeps the build, height and hair the update leaves out', () => {
    const out = preserveOmittedPhysicalTraits('Tall, lean twenty-year-old woman with red hair', 'Twenty-year-old woman in a grey travel cloak');
    assert.match(out, /^Tall, lean twenty-year-old woman with red hair; Twenty-year-old woman/);
});

test('a person who grew keeps the hair the new look leaves out', () => {
    assert.equal(preserveOmittedPhysicalTraits('Rangy thirteen-year-old girl with long blue hair', 'Eighteen-year-old woman in a fur cloak'), 'long blue hair; Eighteen-year-old woman in a fur cloak');
});

test('an update with no age keeps the stored one', () => {
    assert.match(preserveOmittedPhysicalTraits('Rangy thirteen-year-old girl with long blue hair', 'Muddy boots and a torn cloak'), /thirteen-year-old girl/);
});

test('a size, someone else\'s age, styling with "length" and an age after "with" are read rightly (review, 3 Dec)', () => {
    assert.equal(preserveOmittedPhysicalTraits('Tall, lean twenty-year-old woman with red hair', 'Woman of about six feet in a grey travel cloak'), 'Tall, lean twenty-year-old woman with red hair; Woman of about six feet in a grey travel cloak');
    assert.match(preserveOmittedPhysicalTraits('Tall, lean twenty-year-old woman with red hair', 'Woman in a cloak with a two-year-old on her hip'), /^Tall, lean twenty-year-old woman with red hair; /);
    assert.match(preserveOmittedPhysicalTraits('Long blue hair, green eyes', 'Hair tied back with a length of leather cord, muddy boots'), /^Long blue hair/);
    assert.match(preserveOmittedPhysicalTraits('Long blue hair, green eyes', 'Braid swinging against her knee-length kirtle'), /Long blue hair/);
    assert.equal(preserveOmittedPhysicalTraits('Slight thirteen-year-old girl with a twelve-year-old face', 'Eighteen-year-old woman in a fur cloak'), 'Eighteen-year-old woman in a fur cloak');
});

test('a change of age reaches the other forms that said the old age, in their own words', () => {
    const forms = [{ name: 'Human', appearance: 'Woman of about 18' }, { name: 'Winged', appearance: 'Thirteen-year-old girl with violet wings, aged thirteen' }, { name: 'Bird', appearance: 'Hawk-sized thunderbird' }, { name: 'Kid', appearance: 'Child of about 13' }];
    assert.deepEqual(carryAgeToForms(forms, 'Human', 'Thirteen-year-old girl', 'Woman of about 18').map(form => form.appearance), ['Woman of about 18', 'Eighteen-year-old girl with violet wings, aged eighteen', 'Hawk-sized thunderbird', 'Child of about 18']);
    assert.equal(carryAgeToForms(forms, 'Human', 'Tall woman', 'Woman of about 18'), forms, 'no old age: nothing to carry');
});

test('second review, 3 Dec: an age before "in", a later "aged", jaw-length hair, a sister\'s age and a size', () => {
    assert.equal(preserveOmittedPhysicalTraits('Rangy thirteen-year-old girl with long blue hair', 'Woman of about eighteen in a fur cloak'), 'long blue hair; Woman of about eighteen in a fur cloak');
    assert.equal(preserveOmittedPhysicalTraits('Long blue hair, green eyes', 'Jaw-length hair'), 'green eyes; Jaw-length hair');
    const forms = [{ name: 'Human', appearance: 'x' }, { name: 'Winged', appearance: 'Girl with violet wings, aged thirteen, holding her thirteen-year-old sister\'s hand, tail of about thirteen feet' }, { name: 'Loud', appearance: 'THIRTEEN-YEAR-OLD girl' }];
    assert.deepEqual(carryAgeToForms(forms, 'Human', 'Thirteen-year-old girl', 'Woman of about eighteen').slice(1).map(form => form.appearance), ['Girl with violet wings, aged eighteen, holding her thirteen-year-old sister\'s hand, tail of about thirteen feet', 'EIGHTEEN-YEAR-OLD girl']);
});

// Whether someone NPC State keeps can talk yet (modules/director/can-talk.js): no newborn, infant, baby, toddler, hatchling, age of 3 or under or animal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canTalk } from '../../modules/director/can-talk.js';

// (the owner's chat, 21 Dec: `~ npc Ys | gender: female | looks: newborn | with you: yes | condition: newly hatched`, `looks: newborn` stored as ~3)
const YS = { name: 'Ys', gender: 'female', apparentAge: '~3', condition: 'newly hatched', appearance: 'Newborn human infant girl with a damp cap of dark hair and wide unfocused eyes.' };

test('a newborn, an infant, a baby, a toddler, a hatchling or someone 3 or under cannot talk yet', () => {
    assert.equal(canTalk(YS), false, 'the owner\'s Ys');
    assert.equal(canTalk({ name: 'Az', apparentAge: 'newborn' }), false);
    assert.equal(canTalk({ name: 'Az', condition: 'newly hatched, hungry' }), false);
    assert.equal(canTalk({ name: 'Az', appearance: 'A tiny hatchling, scales still soft.' }), false);
    assert.equal(canTalk({ name: 'Az', role: 'infant' }), false);
    assert.equal(canTalk({ name: 'Az', role: 'the miller\'s baby' }), false);
    assert.equal(canTalk({ name: 'Az', apparentAge: '~1' }), false);
    assert.equal(canTalk({ name: 'Az', age: '6 months' }), false);
    assert.equal(canTalk({ name: 'Az', age: '0' }), false);
    assert.equal(canTalk({ name: 'Az', apparentAge: '~3', appearance: 'A sturdy toddler in a wool smock.' }), false);
    assert.equal(canTalk({ name: 'Az', appearanceForms: [{ name: 'human', appearance: 'A newborn girl, pink and wailing.' }], currentForm: 'human' }), false, 'the form they are in now');
    assert.equal(canTalk({ name: 'Ys', apparentAge: '~3', condition: 'asleep, fed', appearance: 'Tiny, red-faced girl swaddled in grey wool.' }), false, '~3 (NPC State\'s newborn) alone, the condition and look rewritten');
    assert.equal(canTalk({ name: 'Az', appearance: 'Tiny, wrinkled newborn girl with a damp cap of hair.' }), false, 'the look past its first comma');
    assert.equal(canTalk({ name: 'Az', age: '3 months' }), false);
});

test('an animal or a mount cannot talk; a person with a beast form can', () => {
    assert.equal(canTalk({ name: 'Bramble', species: 'horse' }), false);
    assert.equal(canTalk({ name: 'Ash', species: 'Dire wolf' }), false);
    assert.equal(canTalk({ name: 'Pip', role: 'pack mule' }), false);
    assert.equal(canTalk({ name: 'Rook', role: 'Kael\'s hound' }), false);
    assert.equal(canTalk({ name: 'Vey', species: 'dragon', apparentAge: '~25', appearance: 'Took the form of a tall woman with copper eyes.' }), true, 'a dragon in a grown person\'s form');
    assert.equal(canTalk({ name: 'Tam', role: 'horse trader' }), true, 'a horse trader is a person');
    assert.equal(canTalk({ name: 'Wren', species: 'werewolf' }), true);
    assert.equal(canTalk({ name: 'Varn', role: 'the Bull' }), true, 'a nickname in a role');
    assert.equal(canTalk({ name: 'Mott', role: 'Varn\'s pet' }), true);
    assert.equal(canTalk({ name: 'Old Red', species: 'bull' }), false, 'a species');
});

test('grown, or someone else\'s baby: they talk', () => {
    assert.equal(canTalk({ ...YS, apparentAge: '~14' }), true, 'they grew: the age they look now wins over a stale condition and look');
    assert.equal(canTalk({ ...YS, apparentAge: '~8', appearance: 'A small girl with dark braids.' }), true);
    assert.equal(canTalk({ name: 'Mara', appearance: 'Baby-faced young woman with freckles.' }), true);
    assert.equal(canTalk({ name: 'Bors', role: 'infantry captain' }), true);
    assert.equal(canTalk({ name: 'Nell', role: 'nursemaid to the infant prince' }), true);
    assert.equal(canTalk({ name: 'Ida', condition: 'tired, carries her newborn' }), true);
    assert.equal(canTalk({ name: 'Ida', appearance: 'Tall woman in a grey shawl, a baby asleep against her shoulder.' }), true, 'a baby well past the look\'s first words');
    assert.equal(canTalk({ name: 'Old Pell', background: 'Hatched as a newborn in the ash of the old war.' }), true, 'history is not the body they have now');
    assert.equal(canTalk({ name: 'Hale', age: '25 years, 2 months' }), true, 'the years said, not the months');
    assert.equal(canTalk({ name: 'Tib', apparentAge: '~4' }), true);
    assert.equal(canTalk({ name: 'Tib' }), true);
    assert.equal(canTalk(null), true, 'nothing known: nothing held back');
});

// (the review of 21 Dec: when unsure they talk; a false "cannot talk" is worse than a missed infant)
test('the form they are in now decides for a shifter; a mythic species talks', () => {
    const forms = [{ name: 'human', appearance: 'Tall grey-eyed man' }, { name: 'wolf', appearance: 'A huge grey wolf with amber eyes' }];
    assert.equal(canTalk({ name: 'Garr', species: 'wolf', apparentAge: '~30', appearanceForms: forms, currentForm: 'human' }), true, 'a wolf shifter in a man\'s form');
    assert.equal(canTalk({ name: 'Garr', species: 'human', apparentAge: '~30', appearanceForms: forms, currentForm: 'wolf' }), false, 'in the wolf\'s form');
    assert.equal(canTalk({ name: 'Kiyo', species: 'fox (kitsune)', apparentAge: '~25' }), true);
    assert.equal(canTalk({ name: 'Kiyo', species: 'nine-tailed fox', apparentAge: '~25' }), true);
    assert.equal(canTalk({ name: 'Mrr', species: 'cat folk', apparentAge: '~25' }), true);
    assert.equal(canTalk({ name: 'Garr', species: 'wolf', apparentAge: '~30', appearanceForms: forms, currentForm: 'Human ' }), true, 'matched as NPC State matches a form');
    assert.equal(canTalk({ name: 'Garr', species: 'wolf', apparentAge: '~30', appearanceForms: [], currentForm: 'human' }), true, 'no entry for the form: its name alone');
    assert.equal(canTalk({ name: 'Bok', species: 'bull', apparentAge: '~30', appearanceForms: [{ name: 'man', appearance: 'Broad man built like an ox' }], currentForm: 'man' }), true, 'like an ox');
});

test('a role\'s nickname or someone else\'s animal is no animal', () => {
    assert.equal(canTalk({ name: 'Sandor', role: 'the Hound' }), true);
    assert.equal(canTalk({ name: 'Kell', role: 'sellsword, the Dog' }), true);
    assert.equal(canTalk({ name: 'Ser Aud', role: 'knight who rides a horse' }), true);
    assert.equal(canTalk({ name: 'Rook', role: 'Kael\'s hound' }), false, 'still an animal');
    assert.equal(canTalk({ name: 'Rook', role: 'the baron\'s hound' }), false, 'someone\'s hound is no nickname');
});

test('decades, centuries and ages in words past ten are grown; small counts in words are not', () => {
    for (const age of ['2 centuries', 'about 3 decades', 'one hundred', 'twenty-two', '2,000 years']) assert.equal(canTalk({ name: 'Vey', age }), true, age);
    for (const age of ['two', 'a few days old']) assert.equal(canTalk({ name: 'Az', age }), false, age);
});

test('sayings name no baby; a newborn said otherwise is one', () => {
    for (const [field, said] of [['condition', 'sleeping like a baby'], ['condition', 'drunk, crying like a baby'], ['appearance', 'Round baby face and freckles'],
        ['appearance', 'Baby blue eyes and blonde curls'], ['appearance', 'A blonde babe in red leather'], ['role', 'baby sitter'], ['role', 'infant school teacher'],
        ['role', 'the baby of the family'], ['condition', 'a bruise a few days old'], ['condition', 'a woman and a newborn'], ['condition', 'three-day-old wound'], ['condition', 'a week-old cut'],
        ['appearance', 'Two-day-old stubble and a broken nose.']]) {
        assert.equal(canTalk({ name: 'Mara', [field]: said }), true, said);
    }
    for (const [field, said] of [['appearance', 'A wrinkled and squalling newborn'], ['appearance', 'Small, red-faced and wrinkled newborn girl'], ['condition', 'new born'],
        ['condition', 'a few days old'], ['appearance', 'Tiny girl, two weeks old, with dark hair.'], ['appearance', 'A one-year-old girl'], ['condition', 'born three days ago'],
        ['condition', 'a babe in arms']]) {
        assert.equal(canTalk({ name: 'Az', [field]: said }), false, said);
    }
});

test('a midwife or a mother who delivered a baby talks; a freshly delivered newborn does not', () => {
    assert.equal(canTalk({ role: 'midwife, delivers newborns' }), true);
    assert.equal(canTalk({ condition: 'recently delivered a baby' }), true);
    assert.equal(canTalk({ appearance: 'A freshly delivered newborn, red and squalling.' }), false);
});

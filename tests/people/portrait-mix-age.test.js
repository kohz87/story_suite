// Who is told of as an adult in a Dark Fantasy Mix portrait, read from the many ways an age is written, and the words for a body's shape taken out for everyone else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ageStanding, portraitAgeStanding } from '../../modules/people/portrait/mix/age-standing.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
import { dropBodyWords, hasBodyWords } from '../../modules/people/portrait/mix/body-words.js';

const each = (want, list) => { for (const age of list) assert.equal(ageStanding(age), want, `"${age}"`); };

test('ages that are clearly 18 or over', () => each('adult', ['18', '24', 24, 'mid-20s', 'mid 20s', 'Mid–20s', 'early twenties', 'late twenties', '30s', '~25', 'about 25', 'looks about 30', 'over 20', '20+',
    '18-25', '30 to 40', 'eighteen', 'twenty-one', '25 years', '25yo', '1,200 years old', '611 years, looks 30', '611, looks mid-20s', 'adult', 'young adult', 'middle-aged', 'elderly', 'centuries', 'Age: 25']));

test('ages with a part under 18 are a child\'s, whatever the other part says', () => each('minor', ['17', 'seventeen', '9', '0', '~14', 'looks 9', 'looks about 12', '611 years, looks 12', '25 / looks 14', 'mid-30s (looks 15)', '16-19', '16 to 30',
    'teen', 'teens', 'late teens', 'mid-teens', 'teenager', 'child', 'a young girl', '10s', 'centuries old, looks like a child', '120 (about 12 in human years)']));

test('an age that cannot be read, or is only nearly 18, is never an adult\'s', () => each('unknown', ['ageless', 'unknown', '?', 'immortal', 'timeless, looks 25', 'nearly 18', 'almost 18', 'under 25', 'not 18', '17 going on 18', '18 next week', '20 but acts 12', 'mid-20s in body, 8 in mind',
    '~18', '~19', 'about 19', '25, looks younger', '6 months', '300 months', 'up to 30', 'less than 20', 'young woman', '-5', '1 8', 'hundreds']));

test('no age given says nothing', () => each('', ['', '  ', null, undefined]));

test('a person is an adult only when every age given is, and nothing else says a child', () => {
    const is = (want, person) => assert.equal(portraitAgeStanding(person), want, JSON.stringify(person));
    is('adult', { age: '24' });
    is('adult', { apparentAge: 'mid-20s' });
    is('adult', { age: '611', apparentAge: 'mid-20s' });
    is('unknown', {});
    is('unknown', { age: '', apparentAge: ' ' });
    is('unknown', { age: 'ageless', apparentAge: 'mid-20s' });
    is('unknown', { age: '24', apparentAge: 'ageless' });
    is('minor', { age: '611', apparentAge: '12' });
    is('minor', { age: '16', apparentAge: '25' });
    is('minor', { age: 16, apparentAge: 'mid-20s' });
    is('unknown', { age: '!', apparentAge: 'mid-20s' });
    is('minor', { age: '24', gender: 'girl' });
    is('minor', { age: '24', appearance: 'A 14-year-old with red hair' });
    is('unknown', { age: '24', appearance: 'A teenage runner with red hair' });
    is('unknown', { age: '24', role: 'a schoolgirl' });
    is('adult', { age: '24', appearance: 'Baby blue eyes, kid gloves' });
});

// NPC State's own reader of apparent ages turns words into a number: "young child" into one from ~18 to ~29.
test('a stored apparent age that may have been "young child" is an adult\'s only beside a real age that agrees', () => {
    const is = (want, person) => assert.equal(portraitAgeStanding(person), want, JSON.stringify(person));
    for (const name of ['Mira', 'Ann', 'Bo', 'Cal', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal', 'Ida', 'Jon', 'Kit']) {
        for (const words of ['young child', 'young girl', 'small child', 'child', 'teen', 'toddler', 'young']) {
            for (const age of ['', '611']) assert.notEqual(portraitAgeStanding(normalizeNpcRecord({ name, age, apparentAge: words })), 'adult', `${name}, ${age || 'no age'}, ${words}`);
        }
    }
    is('adult', { age: '24', apparentAge: '~24' });
    is('adult', { age: 'mid-30s', apparentAge: '~26' });
    is('adult', { age: '611', apparentAge: '~35' });
    is('unknown', { age: '', apparentAge: '~24' });
    is('unknown', { age: '150', apparentAge: '~24' });
});

test('every phrase about the shape of a body is found and taken out with its own adjectives, and the rest stays', () => {
    const cut = (text, want) => { assert.equal(hasBodyWords(text), true, text); assert.equal(dropBodyWords(text), want); assert.equal(hasBodyWords(want), false, want); };
    cut('Red hair, small breasts, and a torn dress.', 'Red hair, and a torn dress.');
    cut('Long hair to her waist, a lamp at her hip, a badge on the chest.', 'Long hair, a lamp, a badge.');
    cut('Waist-length black hair; curvy and tall.', 'long black hair;');
    cut('A large, heavy, high bust, blue eyes', 'Blue eyes');
    cut('Slender woman with green eyes', 'Green eyes');
    cut('flat-chested teenage girl with freckles', 'freckles');
    cut('Human woman, about 155 cm: slight, lean and wiry; a heavy bust and full hips for so thin a frame. Pale, freckled.', 'Human woman, about 155 cm; Pale, freckled.');
    for (const text of ['voluptuous', 'an hourglass figure', 'shapely legs', 'a low-cut gown', 'She wears a coat that hugs her curves', 'full-figured', 'narrow-waisted', 'petite', 'a lush body', 'bare thighs', 'her ample bosom']) cut(text, '');
});

test('a text with no such word is left exactly as it is', () => {
    for (const text of ['A slim book in her hand.', 'a waistcoat and a chestnut horse', 'She has a thin face, thin lips  and freckles.', 'the old building behind her', '']) {
        assert.equal(hasBodyWords(text), false, text);
        assert.equal(dropBodyWords(text), text);
    }
});

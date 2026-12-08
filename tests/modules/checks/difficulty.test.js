import test from 'node:test';
import assert from 'node:assert/strict';
import { dcOf } from '../../../modules/checks/difficulty.js';
import { numbersOf } from '../../../modules/checks/numbers-read.js';

const numbers = numbersOf({});

test('the difficulty words map to their settings, and normal is fair', () => {
    assert.equal(dcOf('easy', numbers), 10);
    assert.equal(dcOf('fair', numbers), 12);
    assert.equal(dcOf('hard', numbers), 16);
    assert.equal(dcOf('very hard', numbers), 18);
    assert.equal(dcOf('Near  Impossible', numbers), 20);
    assert.equal(dcOf('normal', numbers), 12, 'without the mark skillsPass, normal is fair');
    assert.equal(dcOf('normal', numbers, true), 14, 'under skillsPass, normal is the default difficulty');
});

test('a whole number from 1 to 40 is itself, with or without "dc"', () => {
    assert.equal(dcOf('dc 22', numbers), 22);
    assert.equal(dcOf('7', numbers), 7);
    assert.equal(dcOf(40, numbers), 40);
    assert.equal(dcOf(0, numbers), null);
    assert.equal(dcOf('41', numbers), null);
});

test('an unknown word is null, and the words follow the settings', () => {
    assert.equal(dcOf('impossible', numbers), null);
    assert.equal(dcOf(undefined, numbers), null);
    assert.equal(dcOf('easy', numbersOf({ dcEasy: 8 })), 8);
    assert.equal(dcOf('normal', numbersOf({ dcFair: 11 })), 11);
});

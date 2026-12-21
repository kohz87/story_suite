// Background lives, a draw with `bands` (owner 21 Dec: picks spread over time): one seen in the last 7 story days, one 8 to 30 days ago, one longer ago,
// an empty group's pick taken from the next with someone left, never someone who cannot talk yet; a draw without the flag chooses as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bandOf, movedOn } from '../../../modules/director/lives/choose.js';
import { readLives } from '../../../modules/director/lives/domain.js';

// On day 50: reply 9 was 1 day ago, 8 seven days, 7 eight days, 6 thirty days, 5 thirty-one days, 1 forty-nine days.
const marks = [[1, 1], [5, 19], [6, 20], [7, 42], [8, 43], [9, 49]];
const lives = (rows = {}) => readLives({ rows, told: {}, now: [{ day: 49, seed: 'seed', marks }] });
const who = (person, seenTurn, extra = {}) => ({ person, goal: `the goal of ${person}`, seenTurn, ...extra });
const draw = (people, extra = {}) => movedOn({ people, lives: lives(), day: 50, bands: true, ...extra }).map(row => row.person);
const band = name => Number(name.split('_')[1][0]);

test('the groups by days since they were last seen: 1 to 7, 8 to 30, more than 30; before the marks can tell, long ago; this very day, none', () => {
    assert.deepEqual([9, 8, 7, 6, 5, 1].map(turn => bandOf(turn, marks, 50)), [0, 0, 1, 1, 2, 2]);
    assert.equal(bandOf(1, marks.slice(1), 50), 2, 'before the first mark');
    assert.equal(bandOf(9, marks, 49), -1, 'seen this very day');
});

test('one from each group, in that order, the same whatever order they come in', () => {
    const people = [[0, 9], [0, 8], [1, 7], [1, 6], [2, 5], [2, 1]].flatMap(([n, turn]) => ['a', 'b'].map(name => who(`npc_${n}${turn}${name}`, turn)));
    const drawn = draw(people);
    assert.deepEqual(drawn.map(band), [0, 1, 2]);
    assert.deepEqual(draw([...people].reverse()), drawn);
    assert.deepEqual(movedOn({ people, lives: lives(), day: 50, bands: true }), movedOn({ people: [...people].reverse(), lives: lives(), day: 50, bands: true }));
});

test('an empty group gives its pick to the next one with someone left, never the same person twice', () => {
    const recent = ['a', 'b', 'c', 'd'].map(name => who(`npc_0${name}`, 9));
    const middle = ['a', 'b', 'c', 'd'].map(name => who(`npc_1${name}`, 7));
    const long = ['a', 'b', 'c', 'd'].map(name => who(`npc_2${name}`, 1));
    assert.deepEqual(draw([...middle, ...long]).map(band), [1, 1, 2], 'no one recent: its pick goes to the middle');
    assert.deepEqual(draw([...recent, ...long]).map(band), [0, 2, 2], 'no one in the middle: long ago takes its pick');
    assert.deepEqual(draw([...recent, ...middle]).map(band), [0, 1, 1], 'no one long ago: the middle');
    assert.deepEqual(draw(recent).map(band), [0, 0, 0], 'only recent: three of them');
    assert.equal(new Set(draw(recent)).size, 3);
    assert.deepEqual(draw(recent.slice(0, 2)).length, 2, 'two people: two picks');
    assert.deepEqual(draw([who('npc_now', 9)], { day: 49 }), [], 'someone seen this very day has not been away');
});

test('never someone who cannot talk yet, nor the dead: the pick goes to someone else', () => {
    const people = [who('npc_0a', 9, { talks: false }), who('npc_0b', 9, { dead: true }), who('npc_1a', 7), who('npc_2a', 1)];
    assert.deepEqual(draw(people).sort(), ['npc_1a', 'npc_2a']);
    assert.deepEqual(draw([who('npc_0a', 9, { talks: false })]), []);
    assert.deepEqual(movedOn({ people: [who('npc_0a', 9, { talks: false })], lives: lives(), day: 50 }).map(row => row.person), ['npc_0a'], 'a draw from before chose them');
});

test('a draw without the flag chooses as before: groups of 1 to 3, 4 to 20 and 21 or more days, one each, no fallback', () => {
    const people = [who('npc_0a', 9), who('npc_0b', 9), who('npc_0c', 9), who('npc_x', 8)];
    assert.deepEqual(movedOn({ people, lives: lives(), day: 50 }).length, 2, 'seven days ago is the old middle group; no one older');
    assert.deepEqual(draw(people).length, 3);
});

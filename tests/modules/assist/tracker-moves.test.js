// Which item lines of the tracking model may run: moves and uses of what the Bag lists, never more of it and never a new thing (made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChanges } from '../../../core/capture.js';
import { movesAllowed, movesWanted } from '../../../modules/assist/tracker-parts/moves.js';
import { trackerPrompt } from '../../../modules/assist/tracker.js';

const row = (name, qty, at = 'carried', where = '') => ({ name, qty, at, where });
const BAG = { here: 'Tollhouse / Yard', bags: ['Deep Sack'], mounts: ['Ash handcart', 'Oak dray'],
    rows: [row('Deep Sack', 1), row('Tallow keg', 2, 'mount', 'Oak dray'), row('Flour', 3, 'bag', 'Deep Sack'), row('Rope', 2), row('Hides', 4, 'place', 'Tollhouse / Loft')] };
const kept = (...raw) => movesAllowed(parseChanges(raw.join('\n')).lines, BAG).map(line => line.raw);

test('moves and uses of listed things pass', () => {
    const lines = ['- item Tallow keg | qty: 2 | to: Deep Sack', '- item Rope | qty: 1 | left at: Tollhouse / Loft', '- item Flour | qty: 1', '+ item Hides | qty: 4 | from: Tollhouse / Loft | on: Ash handcart', '~ item Rope | on: Oak dray'];
    assert.deepEqual(kept(...lines), lines);
});

test('nothing new, nothing more than there is, no unknown bag, cart or far place, nothing where it lies already', () => {
    for (const line of ['+ item Gold ring | qty: 1', '+ item Rope | qty: 1', '+ item Rope | qty: 1 | from: Mira', '+ item Hides | qty: 5 | from: Tollhouse / Loft', '- item Gold ring | qty: 1', '- item Rope | qty: 3',
        '- item Rope', '- item Rope | qty: 1 | to: Mira', '- item Rope | qty: 1 | left at: Far Harbour', '- item Flour | qty: 1 | to: Deep Sack', '~ item Tallow keg | on: Oak dray', '~ item Rope | on: Sledge',
        '~ item Rope | qty: 50', '~ item Rope | name: Gold rope', '- item Rope | qty: 1 | reward: 50', '+ coin 5', '- coin 5']) assert.deepEqual(kept(line), [], line);
    assert.deepEqual(kept('- item Rope | qty: 2 | to: Deep Sack', '- item Rope | qty: 1'), ['- item Rope | qty: 2 | to: Deep Sack'], 'the same two ropes are not moved twice');
});

test('asked only when the reply wrote no item line and there is something to look for', () => {
    assert.equal(movesWanted(['~ place Mill', '~ npc Sai | goal: eat'], BAG), true);
    assert.equal(movesWanted(['+ item Rope | qty: 1'], BAG), false);
    assert.equal(movesWanted([], { ...BAG, rows: [] }), false);
    assert.equal(movesWanted([], null), false);
    const base = { grammar: ['~ chatter Name: x', '? choice Climb'], persona: 'Astra', story: 'First.' };
    const text = trackerPrompt({ ...base, things: BAG });
    assert.match(text, /"""\nFirst\.\n"""\n\nThen the things Astra already has\.[\s\S]*Tallow keg x2 \(on Oak dray\)[\s\S]*Last, always write/);
    assert.doesNotMatch(trackerPrompt(base), /Then the things/);
});

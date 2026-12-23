// Which known places a text names (note-parts/named-places.js): the one reading for the lines about places just named; short names (owner, 23 Dec).
import test from 'node:test';
import assert from 'node:assert/strict';

import { namedPlaces } from '../../../modules/atlas/atlas/note-parts/named-places.js';

let next = 0;
const place = (name, kind = 'village', more = {}) => ({ id: `p${next += 1}`, name, kind, region: 'Vale', aliases: [], ...more });
const named = (places, said) => namedPlaces({ places }, said).map(entry => entry.place.name);
const TARNOW = place('Tarnow Village');

test('a town, village or fort goes by its name without the kind word, written with its capital', () => {
    const all = [TARNOW, place('Wolmar Outpost', 'fort'), place('Cold Fen Crossing', ''), place('Osk Lock Town', 'lock town')];
    assert.deepEqual(named(all, 'From Tarnow by Wolmar and Cold Fen to Osk Lock.'), ['Tarnow Village', 'Wolmar Outpost', 'Cold Fen Crossing', 'Osk Lock Town']);
    assert.deepEqual(named(all, "We leave Tarnow's gate, then Tarnow Village."), ['Tarnow Village']);
    assert.deepEqual(named(all, 'the tarnow road; a cold fen'), []);
    assert.deepEqual(named(all, 'Cold it was. The Fen lay still.'), [], 'all the leading words');
});

test('two that begin so name neither; an exact name or other name wins', () => {
    assert.deepEqual(named([TARNOW, place('Tarnow Keep', 'fort')], 'To Tarnow.'), []);
    assert.deepEqual(named([TARNOW, place('Tarnow Old Harbour', 'port')], 'To Tarnow.'), []);
    assert.deepEqual(named([TARNOW, place('Tarnow Keep', 'fort')], 'To Tarnow Keep.'), ['Tarnow Keep']);
    assert.deepEqual(named([TARNOW, place('Tarnow', 'ruin')], 'To Tarnow.'), ['Tarnow']);
    assert.deepEqual(named([TARNOW, place('Mill', 'site', { aliases: ['Tarnow'] })], 'To Tarnow.'), ['Mill']);
    assert.deepEqual(named([TARNOW, place('Tarnow Ruins', 'ruin'), place('Tarnow Village / Loft', 'building')], 'To Tarnow.'), ['Tarnow Village'], 'a ruin or a town\'s part is no second town');
});

test('no short name: a plain word, a region, a possessive, a rest that is no kind word, a wild or hidden place, another name going on, a lone word that starts a sentence', () => {
    assert.deepEqual(named([place('North Watch', 'fort')], 'We head for the North.'), []);
    assert.deepEqual(named([place('Vale Town', 'town')], 'Across the Vale.'), []);
    assert.deepEqual(named([place("Hollin's Keep", 'fort')], "It is Hollin's coat."), []);
    assert.deepEqual(named([place('Hazel Reach')], 'We ask Hazel.'), []);
    assert.deepEqual(named([place('Marsh Crossing', 'wild')], 'Over the Marsh.'), []);
    assert.deepEqual(named([place('Tarnow Village', 'village', { hidden: true })], 'To Tarnow.'), []);
    assert.deepEqual(named([TARNOW], 'To the Tarnow Ruins.'), []);
    assert.deepEqual(named([TARNOW], 'Tarnow frowned.'), []);
});

test('an entry says how it was named, once a place, in the order named', () => {
    const shackles = place('Shackles City', 'city', { aliases: ['Shackles'] });
    const read = said => namedPlaces({ places: [TARNOW, shackles] }, said).map(entry => [entry.place.name, entry.alias, entry.sure]);
    assert.deepEqual(read('Shackles clinked.'), [['Shackles City', true, false]]);
    assert.deepEqual(read('Shackles clinked. To Tarnow and Shackles City.'), [['Shackles City', false, true], ['Tarnow Village', true, true]]);
});

test('a name seen only as a lone word that starts a sentence says so; a person\'s name names no place', () => {
    const osk = place('Osk');
    const read = (said, people) => namedPlaces(Object.freeze({ places: [osk, TARNOW] }), said, people).map(entry => [entry.place.name, entry.sure, entry.opens]);
    assert.deepEqual(read('Osk frowned.'), [['Osk', true, true]]);
    assert.deepEqual(read('Osk frowned. To Osk!'), [['Osk', true, false]]);
    assert.deepEqual(read('To Osk and Tarnow, to Tarnow Village.', new Set(['Osk', 'Tarnow'])), [['Tarnow Village', true, false]]);
});

test('a frozen world is read again for another text', () => {
    const world = Object.freeze({ places: Object.freeze([TARNOW]) });
    assert.equal(namedPlaces(world, 'To Tarnow.').length, 1);
    assert.equal(namedPlaces(world, 'We wait.').length, 0);
    assert.equal(namedPlaces(world, 'To Tarnow.').length, 1);
    assert.equal(namedPlaces(world, 'To Tarnow.', new Set(['Tarnow'])).length, 0, 'or with other people');
});

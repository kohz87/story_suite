// Owner, 2 Jan (played chat): a reply that began on the road two miles from Bluewatch and ended at its gate was told nobody of the village, so the story made up
// a healer where the world has Kel. The People here line now also names the people of a town close by, or of one the reader's message names.
import test from 'node:test';
import assert from 'node:assert/strict';

import { hereLine } from '../../../../modules/cast/cast/note.js';
import { readEntry } from '../../../../modules/cast/cast/entries.js';

const raw = (id, place) => ({ pack: 'w', packVersion: '1', kind: 'figure', id, name: `Person ${id}`, role: '', look: '', start: { place } });
const entries = [raw('a', 'Harrow Village'), raw('b', 'Harrow Village / Yard'), raw('c', 'Kesh')].map(readEntry);
const cast = { entries, byKey: new Map(entries.map(entry => [entry.key, entry])) };
const slice = { people: Object.fromEntries(entries.map(entry => [entry.key, { name: entry.name, aliases: [], where: entry.place, doing: '' }])), meeting: null };
const harrow = { key: 'id:harrow', name: 'Harrow Village', kind: 'village', up: [] };
const spots = { 'Harrow Village': harrow, 'Harrow Village / Yard': { key: 'id:yard', name: 'Harrow Village / Yard', kind: 'yard', up: [harrow] }, Kesh: { key: 'id:kesh', name: 'Kesh', kind: 'city', up: [] }, 'Post Road / Ditch': { key: 'id:ditch', name: 'Post Road / Ditch', kind: 'road', open: true, up: [] } };
const line = (place, { km = {}, said = '' } = {}) => hereLine(slice, {
    cast, party: { place, region: '', locate: name => spots[name] ?? null }, present: new Set(), pinned: new Set(), said,
    query: (name, { to }) => (name === 'atlas.travel' && to in km ? km[to] : null),
});

test('on the road: the people of a town up to 10 km off, with their town; a far town is left out', () => {
    const near = line('Post Road / Ditch', { km: { 'Harrow Village': { km: 3.4, days: 0.5 }, Kesh: { km: 60, days: 3 } } });
    assert.match(near, /Person a, is at Harrow Village; Person b, is at Harrow Village\.$/);
    assert.doesNotMatch(near, /Person c/);
    assert.match(line('Post Road / Ditch', { km: { 'Harrow Village': { km: null, days: 0.02 } } }), /Person a/, 'a short road with no length told');
    assert.equal(line('Post Road / Ditch', { km: { 'Harrow Village': { km: 20, days: 1 } } }), '');
    assert.equal(line('Post Road / Ditch'), '', 'nothing known of the way');
});

test('a town the message names, its kind word left off or not; no part of a longer word', () => {
    assert.match(line('Post Road / Ditch', { said: 'We ride on to kesh.' }), /Person c, is at Kesh\.$/);
    assert.match(line('Kesh', { said: 'Back to Harrow, then.' }), /Person c; Person a, is at Harrow Village/, 'the town they are in comes first');
    assert.equal(line('Post Road / Ditch', { said: 'A harrowing keshir.' }), '');
});

test('in a town, one close by is not told unless it is named', () => {
    const inKesh = line('Kesh', { km: { 'Harrow Village': { km: 2, days: 0.1 } } });
    assert.match(inKesh, /Person c\.$/);
    assert.doesNotMatch(inKesh, /Person a/);
});

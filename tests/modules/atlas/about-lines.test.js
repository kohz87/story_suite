// What the narrator is told places are (note-parts/about-lines.js; owner, 13 Dec): the scene's place by its map line, and the places the
// reader's message and the last reply name.
import test from 'node:test';
import assert from 'node:assert/strict';

import { part } from '../../../modules/atlas/atlas/index.js';
import { at, makeState, queryFor } from './helpers/fake-ctx.js';

const PACK = {
    places: [
        { name: 'Auvoth', kind: 'city', x: 59, y: 110, note: 'Guild city over the Depths; charts and salvage.' },
        { name: 'Auvoth / Pale Market', aliases: ['Pale Market'], kind: 'district', x: 59, y: 110, note: 'Monthly salvage auction.' },
        { name: 'Auvoth / Back Lane', kind: 'district', x: 59, y: 110 },
        { name: 'Coinwater', kind: 'city', x: 64, y: 50, note: 'Mint town; honest scales.' },
        { name: 'Glassdock', kind: 'port', x: 62, y: 72, note: 'Glass and river freight.' },
        { name: 'Shorn', kind: 'city', x: 50, y: 95, note: 'Ducal seat.' },
        { name: 'Rest', kind: 'village', x: 40, y: 95, note: 'An inn and a well.' },
        { name: 'Bare Ford', kind: 'village', x: 41, y: 95 },
        { name: 'Sealed Vault', kind: 'site', x: 80, y: 110, hidden: true, note: 'The secret vault.' },
        { name: 'Longtown', kind: 'town', x: 10, y: 10, note: 'salt, fish and rope '.repeat(24) },
    ],
    routes: [],
};
const told = (place, said = '', reply = '') => {
    const state = at(makeState({ place }), place);
    const lines = part.context.tail({ state, query: (name, args) => queryFor(PACK)(state, name, args), settings: () => ({}), chat: { length: 3, lastUser: said, lastReply: reply } }).optional;
    return { here: lines.find(line => line.startsWith('Here: ')) ?? '', named: lines.find(line => line.startsWith('Mentioned: ')) ?? '', lines };
};

test('the place the scene is at is told by its line, first of all; a spot without one by its town\'s; a place with none is not told', () => {
    assert.equal(told('Coinwater').lines[0], 'Here: Coinwater — Mint town; honest scales.');
    assert.equal(told('Auvoth / Pale Market').here, 'Here: Auvoth / Pale Market — Monthly salvage auction.');
    for (const spot of ['Auvoth / Back Lane', 'Auvoth · Southern Gatehouse', 'Auvoth / The Sled & Winch']) assert.equal(told(spot).here, 'Here: Auvoth — Guild city over the Depths; charts and salvage.', spot);
    assert.equal(told('Bare Ford').here, '');
    assert.equal(told('Nowhere Known').here, '');
    assert.equal(told('').lines.length, 0);
});

test('places the message and the last reply name are told too: at most three, in the order named, not the one the scene is at, never a hidden one', () => {
    assert.equal(told('Coinwater', 'To Shorn, by Coinwater?', 'The Pale Market opens.').named, 'Mentioned: Shorn — Ducal seat · Auvoth / Pale Market — Monthly salvage auction.');
    assert.equal(told('Bare Ford', 'Shorn, Glassdock, Coinwater or Auvoth?').named, 'Mentioned: Shorn — Ducal seat · Glassdock — Glass and river freight · Coinwater — Mint town; honest scales.');
    assert.equal(told('Coinwater', 'We rest at the Sealed Vault, then Bare Ford.').named, '', 'no hidden place, none without a line, and a small-letter word is no name');
    assert.equal(told('Auvoth / Back Lane', 'What is Auvoth?').named, '', 'already told as Here');
});

test('a name that only points at a town is not told as the town; a spot in a district is told by the district', () => {
    for (const spot of ['Auvoth Road', 'Wilds north of Auvoth', 'Auvoth Reach', 'Coinwater Road Camp']) assert.equal(told(spot).here, '', spot);
    for (const spot of ['Auvoth / Pale Market / Dead Lane', 'Auvoth · Pale Market']) assert.equal(told(spot).here, 'Here: Auvoth / Pale Market — Monthly salvage auction.', spot);
    for (const spot of ['Blue Inn in Auvoth', 'Auvoth (Gatehouse)', 'Auvoth — Back Room']) assert.match(told(spot).here, /^Here: Auvoth — /, spot);
});

test('the longest name counts; an other name two places share, or a lone one that starts a sentence, names nobody', () => {
    const more = [{ name: 'Auvoth Depths', kind: 'dungeon', x: 59, y: 111, note: 'Stacked worlds.' }, { name: 'Shackles City', aliases: ['Shackles'], kind: 'city', x: 1, y: 1, note: 'Free city.' },
        { name: 'Aton / Market', aliases: ['Market Square'], kind: 'district', x: 2, y: 2, note: 'One.' }, { name: 'Bton / Market', aliases: ['Market Square'], kind: 'district', x: 3, y: 3, note: 'Two.' }];
    PACK.places.push(...more);
    try {
        assert.equal(told('Shorn', 'Down the Auvoth Depths.').named, 'Mentioned: Auvoth Depths — Stacked worlds.');
        assert.equal(told('Shorn', 'We wait. Shackles clinked at his wrists.').named, '');
        assert.equal(told('Shorn', 'We sail for Shackles.').named, 'Mentioned: Shackles City — Free city.');
        for (const here of ['Shorn', 'Aton / Market']) assert.equal(told(here, 'To the Market Square.').named, '', here);
    } finally { PACK.places.splice(-more.length); }
});

test('a long line is cut at a whole word within its room', () => {
    const { here } = told('Longtown');
    assert.ok(here.length <= 361 && /(?:salt|fish|and|rope)…$/.test(here), here);
    const { named } = told('Shorn', 'Longtown?');
    assert.ok(named.length < 200 && /[a-z]…$/.test(named), named);
});

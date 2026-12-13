// What is cheap and dear where the scene is (note-parts/market-line.js, trade.js; owner, 13 Dec): told to the narrator and shown on the map.
import test from 'node:test';
import assert from 'node:assert/strict';

import { part } from '../../../modules/atlas/atlas/index.js';
import { atlasView } from '../../../modules/atlas/atlas/map.js';
import { initialAtlas } from '../../../modules/atlas/atlas/domain.js';
import { MARKET_TAIL_BUDGET } from '../../../modules/atlas/atlas/note.js';
import { packWorld, worldOf } from '../../../modules/atlas/atlas/world.js';
import { selectWorld } from '../../../ui/select/world.js';
import { at, makeState, queryFor } from './helpers/fake-ctx.js';

const PACK = {
    regions: [{ id: 'river', name: 'River', makes: ['grain', 'salt fish'], lacks: ['steel', 'medicine'] }, { id: 'bare', name: 'Bare' }, { id: 'waste', name: 'Waste', lacks: ['water'] },
        { id: 'long', name: 'Long', makes: Array.from({ length: 8 }, (_, i) => `very long name of some goods ${i}`) }],
    placeKinds: [{ city: 'city', 'lock town': 'town', dungeon: 'none', shrine: 'site' }],
    places: [
        { name: 'Auvoth', kind: 'city', region: 'river', x: 1, y: 1, note: 'Guild city.' },
        { name: 'Auvoth / Pale Market', kind: 'district', region: 'river', x: 1, y: 1 },
        { name: 'Oxbow', kind: 'lock town', region: 'river', x: 2, y: 2 },
        { name: 'Barak', kind: 'city', region: 'river', x: 3, y: 3, makes: ['highland grain'], lacks: ['rope'] },
        { name: 'Old Pit', kind: 'dungeon', region: 'river', x: 4, y: 4 },
        { name: 'Bell Shrine', kind: 'shrine', region: 'river', x: 5, y: 5 },
        { name: 'Plainstead', kind: 'city', region: 'bare', x: 6, y: 6 },
        { name: 'Dry Well', kind: 'village', region: 'waste', x: 7, y: 7 },
        { name: 'Hid', kind: 'city', region: 'river', x: 8, y: 8, hidden: true },
        { name: 'Longstead', kind: 'city', region: 'long', x: 9, y: 9 },
    ],
    routes: [],
};
const linesAt = place => {
    const state = at(makeState({ place }), place);
    return part.context.tail({ state, query: (name, args) => queryFor(PACK)(state, name, args), settings: () => ({}), chat: { length: 1, lastUser: '', lastReply: '' } }).optional;
};
const market = place => linesAt(place).find(line => /^(?:Cheap|Dear) here: /.test(line)) ?? '';
const RIVER = 'Cheap here: grain, salt fish. Dear: steel, medicine.';

test('a settlement is told its region\'s lists, after what the place is; its own lists stand in for them', () => {
    assert.deepEqual(linesAt('Auvoth').slice(0, 2), ['Here: Auvoth — Guild city.', RIVER]);
    assert.equal(market('Oxbow'), RIVER, 'a kind the pack maps to a town');
    assert.equal(market('Barak'), 'Cheap here: highland grain. Dear: rope.');
    assert.equal(market('Dry Well'), 'Dear here: water.');
});

test('a spot in a town goes by the town; a dungeon, a shrine, a region with no lists and an unknown place are told nothing', () => {
    for (const spot of ['Auvoth / Pale Market', 'Auvoth · The Sled & Winch', 'Blue Inn in Auvoth']) assert.equal(market(spot), RIVER, spot);
    for (const spot of ['Old Pit', 'Bell Shrine', 'Plainstead', 'Nowhere Known', 'Auvoth Road', 'Blue Inn in Hid']) assert.equal(market(spot), '', spot);
});

test('a long list is cut between goods and the line keeps within its room', () => {
    const line = market('Longstead');
    assert.ok(line.length <= MARKET_TAIL_BUDGET * 4 && /goods \d\.$/.test(line), line);
});

test('the map gives the same lists for a place, and the packs are still read when they cannot say regions', () => {
    const query = (name, args) => structuredClone(PACK[args.kind] ?? []);
    const places = selectWorld({ atlasView: atlasView(worldOf(initialAtlas(), packWorld(query)), '') }).places;
    const row = name => { const place = places.find(entry => entry.name === name); return [place.cheap, place.dear]; };
    assert.deepEqual(row('Auvoth / Pale Market'), [['grain', 'salt fish'], ['steel', 'medicine']]);
    assert.deepEqual(row('Old Pit'), [[], []]);
    const partial = packWorld((name, args) => { if (args.kind === 'regions') throw new Error('no'); return query(name, args); });
    assert.equal(partial.readable, true);
    assert.equal(partial.places.find(place => place.name === 'Auvoth').trade, undefined);
});

test('lists changed in the pack are read anew', () => {
    const query = changed => (name, args) => structuredClone(args.kind === 'regions' && changed ? [{ id: 'river', makes: ['eels'] }] : PACK[args.kind] ?? []);
    assert.deepEqual(packWorld(query(false)).places[0].trade.makes, ['grain', 'salt fish']);
    assert.deepEqual(packWorld(query(true)).places[0].trade, { makes: ['eels'], lacks: [] });
});

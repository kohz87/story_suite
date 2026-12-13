// What lives where the scene is (beasts.js, note-parts/beasts-line.js): told out in the wild, in place of a town's market line.
import test from 'node:test';
import assert from 'node:assert/strict';

import { part } from '../../../modules/atlas/atlas/index.js';
import { initialAtlas } from '../../../modules/atlas/atlas/domain.js';
import { beastsLine } from '../../../modules/atlas/atlas/note-parts/beasts-line.js';
import { marketLine } from '../../../modules/atlas/atlas/note-parts/market-line.js';
import { MARKET_TAIL_BUDGET } from '../../../modules/atlas/atlas/note.js';
import { packWorld, worldOf } from '../../../modules/atlas/atlas/world.js';
import { at, makeState, queryFor } from './helpers/fake-ctx.js';

const PACK = {
    regions: [{ id: 'north', name: 'The North', aliases: ['Northmark'], makes: ['furs'], beasts: ['dire wolves', 'snow ogres'] }, { id: 'tame', name: 'Tame' }],
    placeKinds: [{ city: 'city', town: 'town', camp: 'outpost', dungeon: 'none', wild: 'none', site: 'site', ruin: 'site' }],
    places: [
        { name: 'Auvoth', kind: 'city', region: 'north', x: 1, y: 1, note: 'Guild city.' },
        { name: 'Frostwood', kind: 'wild', region: 'north', x: 2, y: 2, note: 'Pine country.' },
        { name: 'Old Fane', kind: 'ruin', region: 'north', x: 3, y: 3 },
        { name: 'Deep Pit', kind: 'dungeon', region: 'north', x: 4, y: 4 },
        { name: 'Glass Pit', kind: 'dungeon', region: 'north', x: 5, y: 5, beasts: ['glass crabs'] },
        { name: 'Silent Moor', kind: 'wild', region: 'north', x: 6, y: 6, beasts: [] },
        { name: 'Odd Rock', kind: 'site', region: 'north', x: 7, y: 7 },
        { name: 'Meadowside', kind: 'wild', region: 'tame', x: 8, y: 8 },
        { name: 'Dark Hollow', kind: 'wild', region: 'north', x: 9, y: 9, hidden: true },
    ],
    routes: [],
};
const query = (name, args) => structuredClone(PACK[args.kind] ?? []);
const tail = place => { const state = at(makeState({ place }), place); return part.context.tail({ state, query: (name, args) => queryFor(PACK)(state, name, args), settings: () => ({}), chat: { length: 1, lastUser: '', lastReply: '' } }).optional; };
const NORTH = 'Beasts here, among others: dire wolves, snow ogres. None need appear.';

test('out in the wild the region\'s beasts are told after what the place is; a place\'s own list stands in for them', () => {
    assert.deepEqual(tail('Frostwood').slice(0, 2), ['Here: Frostwood — Pine country.', NORTH]);
    assert.ok(tail('Old Fane').includes(NORTH));
    assert.ok(tail('Old Camp in Frostwood').includes(NORTH));
    assert.ok(tail('Glass Pit').includes('Beasts here, among others: glass crabs. None need appear.'));
});

test('never in a town, nor at a dungeon or site with no list, an empty list, a region with none, or a spot of a hidden place', () => {
    assert.ok(tail('Auvoth').includes('Cheap here: furs.'));
    for (const place of ['Auvoth', 'Auvoth / River Road', 'Deep Pit', 'Odd Rock', 'Silent Moor', 'Meadowside', 'Camp in Dark Hollow', 'Nowhere Known']) assert.equal(tail(place).some(line => line.startsWith('Beasts')), false, place);
});

test('a place the story made has them only as open country; its camp is no market', () => {
    const atlas = initialAtlas();
    const kinds = ['forest', 'mountain road', 'camp', 'tavern', 'forest cottage', 'inn on the north road', 'river town', ''];
    kinds.forEach((kind, i) => { const id = `pl_0000000${i}`; atlas.places[id] = { id, name: `Spot ${i}`, region: i % 2 ? 'Northmark' : 'The North', kind, layer: '', discovered: true, rev: 1 }; atlas.keys[`spot ${i}`] = id; });
    const world = worldOf(atlas, packWorld(query));
    assert.deepEqual(kinds.map((_, i) => beastsLine(world, `Spot ${i}`) === NORTH), [true, true, true, false, false, false, false, false]);
    assert.equal(marketLine(world, 'Spot 2'), '');
});

test('the line keeps within the room of the market line it stands for', () => {
    const many = Array.from({ length: 8 }, (_, i) => `very long name of some terrible beast ${i}`);
    const world = worldOf(initialAtlas(), packWorld((name, args) => (args.kind === 'places' ? [{ name: 'Pit', kind: 'wild', x: 1, y: 1, beasts: many }] : [])));
    const line = beastsLine(world, 'Pit');
    assert.ok(line.length <= MARKET_TAIL_BUDGET * 4 && /beast \d\. None need appear\.$/.test(line), line);
});

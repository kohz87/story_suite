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
    placeKinds: [{ city: 'city', town: 'town', camp: 'outpost', fort: 'outpost', depot: 'outpost', dungeon: 'none', wild: 'none', site: 'site', ruin: 'site' }],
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

// The atlas saves every spot the scene visits before the note is built, so a spot is asked by its saved kind and region.
const visited = spots => {
    const atlas = initialAtlas();
    spots.forEach(([name, kind, region = 'The North'], i) => { const id = `pl_1000000${i}`; atlas.places[id] = { id, name, region, kind, layer: '', discovered: true, rev: 1 }; atlas.keys[name.toLowerCase()] = id; });
    return worldOf(atlas, packWorld(query));
};

test('a saved spot goes by the place its name says it lies in, not by its own kind', () => {
    const world = visited([['Deep Pit / Flooded Cave', 'cave'], ['Glass Pit / Flooded Cave', 'cave'], ['Camp in Silent Moor', 'camp'], ['Auvoth / River Road', 'road'], ['Odd Rock / Broken Road', 'road'], ['Old Camp in Frostwood', 'camp', ''],
        ['Lone Rest', 'settlement'], ['Lone Rest / Back Road', 'road'], ['Frostwood / Ruined Chapel', 'chapel'], ['Fir Dell', 'forest'], ['Camp in Dark Hollow', 'camp']]);
    const line = name => beastsLine(world, name);
    for (const name of ['Deep Pit / Flooded Cave', 'Camp in Silent Moor', 'Auvoth / River Road', 'Odd Rock / Broken Road', 'Lone Rest', 'Lone Rest / Back Road', 'Frostwood / Ruined Chapel']) assert.equal(line(name), '', name);
    assert.equal(line('Glass Pit / Flooded Cave'), 'Beasts here, among others: glass crabs. None need appear.');
    for (const name of ['Old Camp in Frostwood', 'Fir Dell', 'Camp in Dark Hollow']) assert.equal(line(name), NORTH, name);
});

test('a spot known by the name of the place around it does not go round for ever', () => {
    const atlas = initialAtlas();
    atlas.places.pl_20000000 = { id: 'pl_20000000', name: 'Dell in Fir Wood', region: 'The North', kind: 'forest', layer: '', discovered: true, rev: 1 };
    Object.assign(atlas.keys, { 'dell in fir wood': 'pl_20000000', 'fir wood': 'pl_20000000' });
    assert.equal(beastsLine(worldOf(atlas, packWorld(query)), 'Dell in Fir Wood'), NORTH);
});

test('a kind with a word for a building, a cellar or a dungeon is not open country', () => {
    const kinds = ['cave dungeon', 'underground lake', 'desert tomb', 'mountain mine', 'mountain lodge', 'hill watchtower', 'river warehouse', 'forest farmhouse', 'mountain stronghold', 'river wharf', 'valley cities'];
    const world = visited(kinds.map((kind, i) => [`Spot ${i}`, kind]).slice(0, 10));
    kinds.slice(0, 10).forEach((kind, i) => assert.equal(beastsLine(world, `Spot ${i}`), '', kind));
    assert.equal(beastsLine(visited([['Spot', kinds[10]]]), 'Spot'), '');
});

test('of the outposts only a camp the story pitched is no market; a settlement it made is one', () => {
    const own = [['Stonewatch', 'fort'], ['Last Depot', 'depot'], ['Lone Rest', 'settlement'], ['Fire Ring', 'camp']];
    const atlas = visited(own);
    assert.deepEqual(own.map(([name]) => marketLine(atlas, name)), ['Cheap here: furs.', 'Cheap here: furs.', 'Cheap here: furs.', '']);
    const packs = kind => worldOf(initialAtlas(), packWorld((name, args) => (args.kind === 'places' ? [{ name: 'Post', kind, region: 'north', x: 1, y: 1 }] : query(name, args))));
    for (const kind of ['fort', 'depot', 'camp']) assert.equal(marketLine(packs(kind), 'Post'), 'Cheap here: furs.', kind);
});

test('the line keeps within the room of the market line it stands for', () => {
    const many = Array.from({ length: 8 }, (_, i) => `very long name of some terrible beast ${i}`);
    const world = worldOf(initialAtlas(), packWorld((name, args) => (args.kind === 'places' ? [{ name: 'Pit', kind: 'wild', x: 1, y: 1, beasts: many }] : [])));
    const line = beastsLine(world, 'Pit');
    assert.ok(line.length <= MARKET_TAIL_BUDGET * 4 && /beast \d\. None need appear\.$/.test(line), line);
});

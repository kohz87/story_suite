// The shipped Arsveil-Type0 world: every ward of a town has a point of its own, the map's scale is unchanged, the narrator hears the way to a ward,
// and a chat begun when Hulkrow lay on the city's own point keeps what the reader and the story told.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { command, deepFreeze, makeState, query } from '../modules/atlas/helpers/fake-ctx.js';
import { kmScale } from '../../modules/atlas/atlas/where.js';
import { mapSettings } from '../../modules/atlas/places.js';
import { packWorld, worldOf } from '../../modules/atlas/atlas/world.js';
import { placesLine } from '../../modules/atlas/atlas/note-parts/places-line.js';

const { places, routes, placeKinds, regions } = JSON.parse(readFileSync(new URL('../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8')).content;
const PACK = { places, routes, regions };
// The pack as 0.1.25 had it, for the one ward a chat below leans on.
const OLD = { ...PACK, places: places.map(place => (place.id === 'thousand-sails-hulkrow' ? { ...place, x: 40, y: 40 } : place)) };
const byName = new Map(places.map(place => [place.name, place]));
const wards = places.filter(place => place.name.includes(' / ') && placeKinds[byName.get(place.name.split(' / ')[0]).kind] !== 'none');
const worldFrom = pack => worldOf({ places: {}, keys: {}, routes: {} }, packWorld((name, args) => pack[args.kind] ?? []));

test('no ward lies on its town\'s point, and no two wards of a town share one; the Depths\' bands stay under their one entrance', () => {
    assert.equal(wards.length, 68);
    const spots = wards.map(place => `${place.name.split(' / ')[0]} ${place.x},${place.y}`);
    assert.equal(new Set(spots).size, spots.length);
    assert.deepEqual(wards.filter(place => { const town = byName.get(place.name.split(' / ')[0]); return town.x === place.x && town.y === place.y; }).map(place => place.name), []);
    const depths = byName.get('Auvoth Depths');
    assert.ok(places.filter(place => place.name.startsWith('Auvoth Depths / ')).every(place => place.x === depths.x && place.y === depths.y));
});

test('the roads still give 9.6 km a unit, and the narrator hears that Hulkrow lies 500 m south', () => {
    const world = worldFrom(PACK);
    const scale = kmScale(world, mapSettings({}));
    assert.equal(scale, 9.6);
    const line = placesLine(world, 'Thousand Sails', { scale, pointOf: place => place, maxChars: 2000 });
    assert.match(line, /Hulkrow 500 m south\b/);
});

test('an old chat: the reader\'s point for Hulkrow stays, and a spot told from Hulkrow goes with it', () => {
    const run = (state, type, payload, pack) => { const out = command(state, type, payload, { pack }); assert.equal(out.ok, true, out.message); return out.state; };
    const goTo = (state, name, more = {}) => run(deepFreeze({ ...state, domains: { ...state.domains, scene: { place: { name, kind: '', region: '' }, present: [] } } }), 'atlas.visit', { name, parents: true, near: true, ...more }, OLD);
    const seen = (state, name, pack) => { const { x, y } = query(state, 'atlas.view', {}, { pack }).places.find(place => place.name === name); return [x, y]; };
    let state = goTo(goTo(makeState(), 'Thousand Sails'), 'Thousand Sails / Hulkrow');
    state = goTo(state, 'Thousand Sails / Rag Barge', { kind: 'barge', at: '300 m east of Hulkrow' });
    assert.deepEqual(seen(state, 'Thousand Sails / Rag Barge', OLD), [40.03125, 40]);
    assert.deepEqual(seen(state, 'Thousand Sails / Rag Barge', PACK), [40.03125, 39.948], 'it follows the ward');
    assert.deepEqual(seen(state, 'Thousand Sails / Hulkrow', PACK), [40, 39.948], 'a ward nobody moved takes the pack\'s new point');
    const told = run(state, 'atlas.edit', { place: 'Thousand Sails / Hulkrow', at: '500 m south of Thousand Sails' }, OLD);
    assert.deepEqual(seen(told, 'Thousand Sails / Hulkrow', PACK), seen(told, 'Thousand Sails / Hulkrow', OLD));
    assert.notDeepEqual(seen(told, 'Thousand Sails / Hulkrow', PACK), [40, 39.948], 'the reader\'s own point, not the pack\'s');
    state = run(state, 'atlas.edit', { place: 'Thousand Sails / Hulkrow', x: 41, y: 39 }, OLD);
    assert.deepEqual(seen(state, 'Thousand Sails / Hulkrow', PACK), [41, 39]);
});

test('no street note says a ward shares its town\'s point', () => {
    assert.deepEqual(routes.filter(route => /shared anchor/.test(route.note ?? '')), []);
});

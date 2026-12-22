// A new place outside any known town is marked "you are here" at once, at the point the next message saves it at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { at, command, makeState, placeNamed, query } from './helpers/fake-ctx.js';
import { beforeGenerate } from '../../../modules/atlas/atlas/queries.js';

const PACK = { places: [{ name: 'Ninebarge', region: 'Heartland', kind: 'town', x: 35, y: 65 }, { name: 'Sails', region: 'Heartland', kind: 'city', x: 40, y: 40 }], routes: [] };
const options = { pack: PACK };
const WILD = { kind: 'wild', region: 'Heartland' };

const visitOf = state => beforeGenerate({ state, query: (name, args) => query(state, name, args, options) }).commands.find(each => each.type === 'atlas.visit').payload;
const go = state => command(state, 'atlas.visit', visitOf(state), options).state;
const start = () => go(at(makeState(), 'Sails', { kind: 'city', region: 'Heartland' }));

test('a wild place the story just moved to is here before the next message, at the point that message saves', () => {
    const state = at(start(), 'Willow-Copse', WILD);
    const before = JSON.stringify(state);
    const view = query(state, 'atlas.view', {}, options);
    const here = view.places.find(place => place.here);
    assert.deepEqual([here.name, here.id, view.current, here.visited], ['Willow-Copse', 'new:willow-copse', 'new:willow-copse', true]);
    assert.ok(Number.isFinite(here.x) && Number.isFinite(here.y));
    assert.equal(query(state, 'atlas.map', {}, options).current, here.id);
    assert.equal(query(state, 'atlas.place', { id: here.id }, options).here, true);
    assert.equal(JSON.stringify(state), before, 'nothing is stored');
    const saved = go(state);
    const place = placeNamed(saved, 'Willow-Copse');
    assert.deepEqual([place.x, place.y], [here.x, here.y]);
    const after = query(saved, 'atlas.view', {}, options);
    assert.equal(after.current, place.id);
    assert.equal(after.places.length, view.places.length);
});

test('from one wild place to the next: the new one is marked, not the last', () => {
    const state = at(go(at(start(), 'Willow-Flats', WILD)), 'Willow-Copse', WILD);
    const here = query(state, 'atlas.view', {}, options).places.filter(place => place.here);
    assert.deepEqual(here.map(place => place.name), ['Willow-Copse']);
    const saved = placeNamed(go(state), 'Willow-Copse');
    assert.deepEqual([saved.x, saved.y], [here[0].x, here[0].y]);
});

test('its distance to a town is told, and an Edit of it says to wait for the next message', () => {
    const state = at(start(), 'Willow-Copse', WILD);
    assert.ok(query(state, 'atlas.travel', { from: 'new:willow-copse', to: 'Ninebarge' }, options));
    const run = command(state, 'atlas.edit', { place: 'new:willow-copse', kind: 'wood' }, options);
    assert.equal(run.ok, false);
    assert.match(run.message, /once your next message has put it on the map/u);
});

test('a room in a town the map has never heard of is here too, inside that town', () => {
    const view = query(at(start(), 'Gullhaven / Net-Loft', { kind: 'loft', region: 'Heartland' }), 'atlas.view', {}, options);
    const here = view.places.find(place => place.here);
    assert.deepEqual([here.name, here.parent], ['Gullhaven / Net-Loft', 'new:gullhaven']);
});

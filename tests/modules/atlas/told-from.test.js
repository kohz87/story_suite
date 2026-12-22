// A spot told from a ward of its town belongs to that ward (told-from.js): it is worked out from the saved words, follows the ward, and stores nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { command, deepFreeze, makeState, placeNamed, query, queryFor } from './helpers/fake-ctx.js';
import { atlasTail } from '../../../modules/atlas/atlas/note-parts/tail.js';
import { worldOf } from '../../../modules/atlas/atlas/world.js';

const road = (from, to, km) => ({ from, to, km, kind: 'road' });
// Three roads give 10 km a unit (road factor 1.25). Hulkrow has the town's own point, as in the owner's pack.
const PACK = {
    places: [
        { name: 'Sails', kind: 'capital', x: 40, y: 40 }, { name: 'Sails / Hulkrow', aliases: ['Hulkrow'], kind: 'district', x: 40, y: 40 }, { name: 'Sails / Lockhead', aliases: ['Lockhead'], kind: 'district', x: 40.1, y: 40.2 },
        { name: 'Weir', kind: 'town', x: 60, y: 40 }, { name: 'Ford', kind: 'town', x: 40, y: 60 },
    ],
    routes: [road('Sails', 'Weir', 250), road('Sails', 'Ford', 250), road('Weir', 'Ford', 353.55)],
};
const options = { pack: PACK };
const run = (state, type, payload, opts = options) => { const out = command(state, type, payload, opts); assert.equal(out.ok, true, out.message); return out.state; };
const visit = (state, name, at, opts) => run(state, 'atlas.visit', { name, parents: true, near: true, kind: 'house', ...(at ? { at } : {}) }, opts);
const edit = (state, place, more, opts) => run(state, 'atlas.edit', { place, ...more }, opts);
const view = (state, opts = options) => query(state, 'atlas.view', {}, opts).places;
const seen = (state, name, opts) => view(state, opts).find(place => place.name === name);
const from = (state, name, opts) => view(state, opts).find(place => place.id === seen(state, name, opts).from)?.name;
const near = (place, x, y) => assert.ok(Math.abs(place.x - x) < 1e-5 && Math.abs(place.y - y) < 1e-5, `${place.name} at ${place.x}, ${place.y}, not ${x}, ${y}`);
const start = () => visit(visit(visit(makeState(), 'Sails'), 'Sails / House', '150 m east of Hulkrow'), 'Sails / Loft', '100 m north of House');

test('a told spot names its ward, a chain its spot; one told from the town, and a guessed one name none', () => {
    let state = visit(visit(start(), 'Sails / Mill', '500 m south of the centre'), 'Sails / Attic');
    state = visit(state, 'Copse', '2 km north of Hulkrow');
    assert.deepEqual(['Sails / House', 'Sails / Loft', 'Sails / Mill', 'Sails / Attic', 'Copse', 'Sails / Hulkrow'].map(name => from(state, name)), ['Sails / Hulkrow', 'Sails / House', undefined, undefined, 'Sails / Hulkrow', undefined]);
    near(seen(state, 'Sails / House'), 40.015, 40);
    near(seen(state, 'Sails / Loft'), 40.015, 40.01);
    // (with nothing moved, the points are the saved ones to the last digit)
    for (const name of ['Sails / House', 'Sails / Loft']) assert.deepEqual([seen(state, name).x, seen(state, name).y], [placeNamed(state, name).x, placeNamed(state, name).y]);
});

test('the reader moves the ward by words or by x and y: the spot and the chain go with it, saved points untouched; a new spot is told from there', () => {
    const before = start();
    let state = edit(before, 'Sails / Hulkrow', { at: '500 m south of Sails' });
    near(seen(state, 'Sails / House'), 40.015, 39.95);
    near(seen(state, 'Sails / Loft'), 40.015, 39.96);
    assert.deepEqual(placeNamed(state, 'Sails / Loft'), placeNamed(before, 'Sails / Loft'));
    state = visit(state, 'Sails / Shed', '100 m west of Loft');
    near(placeNamed(state, 'Sails / Shed'), 40.005, 39.96);
    state = edit(state, 'Sails / Hulkrow', { x: 41, y: 40 });
    near(seen(state, 'Sails / Loft'), 41.015, 40.01);
    near(seen(state, 'Sails / Shed'), 41.005, 40.01);
});

test('a pack\'s ward told from another ward, and a place outside told from a ward, follow it too; a camp told from a town stays', () => {
    let state = visit(visit(edit(visit(makeState(), 'Sails'), 'Sails / Hulkrow', { at: '200 m south of Lockhead' }), 'House', '150 m east of Hulkrow'), 'Copse', '12 km north of Sails');
    assert.equal(placeNamed(state, 'House').off, undefined);
    near(seen(state, 'Sails / Hulkrow'), 40.1, 40.18);
    state = edit(state, 'Sails / Lockhead', { at: '1 km west of Sails' });
    near(seen(state, 'Sails / Hulkrow'), 39.9, 39.98);
    near(seen(state, 'House'), 39.915, 39.98);
    const moved = { pack: { ...PACK, places: PACK.places.map(place => (place.name === 'Sails' ? { ...place, x: 42 } : place)) } };
    near(seen(state, 'Copse', moved), 40, 41.2);
});

test('north turned round turns every spot of the town alike, told from it or from a ward', () => {
    const state = visit(visit(start(), 'Sails / Mill', '500 m north of Sails'), 'Copse', '12 km north of Sails');
    const down = { ...options, settings: { map: { north: 'down' } } };
    near(seen(state, 'Sails / Mill', down), 40, 39.95);
    near(seen(state, 'Sails / Loft', down), 40.015, 39.99);
    near(seen(state, 'Copse', down), 40, 41.2);
    assert.equal(seen(state, 'Sails / Mill', down).from, undefined);
});

test('one scale: the reader\'s own km per unit measures told distances, the sheet and the narrator\'s line alike', () => {
    const own = { ...options, settings: { map: { kmPerUnit: 20 } } };
    const state = visit(visit(visit(makeState(), 'Sails', '', own), 'Sails / House', '200 m east of Hulkrow', own), 'Copse', '12 km north of Sails', own);
    near(seen(state, 'Sails / House', own), 40.01, 40);
    near(seen(state, 'Copse', own), 40, 40.6);
    assert.equal(query(state, 'atlas.view', {}, own).kmPerUnit, 20);
    const scene = deepFreeze({ ...state, domains: { ...state.domains, scene: { place: { name: 'Sails', kind: '', region: '' }, present: [] } } });
    const tail = atlasTail({ state: scene, query: (name, args) => queryFor(PACK)(scene, name, args), settings: () => own.settings, chat: { lastUser: 'How far is Weir?' } }).optional.join('\n');
    assert.match(tail, /House 200 m east/);
    assert.match(tail, /Weir about 400 km east/);
});

test('a pack that moves the ward moves its spots; one without the ward, or with it under another name, leaves them where they were', () => {
    const state = start();
    const pack = change => ({ pack: { ...PACK, places: PACK.places.flatMap(place => (place.name === 'Sails / Hulkrow' ? change(place) : [place])) } });
    near(seen(state, 'Sails / Loft', pack(place => [{ ...place, y: 39.5 }])), 40.015, 39.51);
    for (const opts of [pack(() => []), pack(place => [{ ...place, name: 'Sails / Rows', aliases: [], y: 39.5 }])]) {
        near(seen(state, 'Sails / House', opts), 40.015, 40);
        assert.equal(seen(state, 'Sails / House', opts).from, undefined);
        near(seen(state, 'Sails / Loft', opts), 40.015, 40.01);
    }
});

test('the reader\'s new name for a ward keeps its spots; a pack\'s own point for a spot wins', () => {
    let state = edit(start(), 'Sails / Hulkrow', { name: 'Sails / Rows' });
    state = edit(state, 'Sails / Rows', { at: '1 km west of Sails' });
    near(seen(state, 'Sails / House'), 39.915, 40);
    assert.equal(from(state, 'Sails / House'), 'Sails / Rows');
});

test('a loop that names given later close leaves its places where they were saved', () => {
    const state = structuredClone(start());
    const house = Object.values(state.domains.atlas.places).find(place => place.name === 'Sails / House');
    house.told = '100 m south of Loft';
    const loop = deepFreeze(state);
    near(seen(loop, 'Sails / House'), 40.015, 40);
    assert.equal(seen(loop, 'Sails / House').from, undefined);
    assert.equal(seen(loop, 'Sails / Loft').from, undefined);
});

test('the narrator\'s line has the spots where they are now, in the same form', () => {
    const state = edit(start(), 'Sails / Hulkrow', { at: '500 m south of Sails' });
    const scene = deepFreeze({ ...state, domains: { ...state.domains, scene: { place: { name: 'Sails / House', kind: '', region: '' }, present: [] } } });
    const tail = atlasTail({ state: scene, query: (name, args) => queryFor(PACK)(scene, name === 'scene.place' ? 'none' : name, args), settings: () => ({}), chat: {} }).optional.join('\n');
    assert.match(tail, /Where places lie from Sails \/ House, as the crow flies: [^\n]*Loft 100 m north · Hulkrow 150 m west/);
});

test('without map settings a joined world has the saved points; with them one frozen world an answer, kept until the settings change', () => {
    const { atlas } = edit(start(), 'Sails / Hulkrow', { at: '500 m south of Sails' }).domains;
    const pack = { places: [], routes: [] };
    assert.equal(worldOf(atlas, pack).find('Sails / House').y, 40);
    const world = worldOf(atlas, pack, {});
    assert.equal(worldOf(atlas, pack, {}), world);
    assert.ok(Object.isFrozen(world) && world.places.every(Object.isFrozen));
    assert.equal(world.find('Sails / House'), world.places.find(place => place.name === 'Sails / House'));
    assert.ok(worldOf(atlas, pack, { east: 'left' }).find('Sails / House').x < 40, 'east on the left');
});

test('a chain out of town follows the ward it starts from; one that starts from a town stays', () => {
    let state = visit(visit(visit(start(), 'Copse', '2 km north of Hulkrow'), 'Hollow', '1 km north of Copse'), 'Dell', '1 km east of Hollow');
    state = visit(visit(state, 'Camp', '12 km north of Sails'), 'Spring', '1 km north of Camp');
    const spring = seen(state, 'Spring');
    state = edit(state, 'Sails / Hulkrow', { at: '5 km south of Sails' });
    near(seen(state, 'Copse'), 40, 39.7);
    near(seen(state, 'Hollow'), 40, 39.8);
    near(seen(state, 'Dell'), 40.1, 39.8);
    near(seen(state, 'Spring'), spring.x, spring.y);
});

test('a pack\'s town told from a ward does not change the scale the told distances are drawn with (found by the random chats)', () => {
    let state = edit(start(), 'Weir', { at: '4 km south-east of Hulkrow' });
    state = visit(edit(state, 'Sails / Hulkrow', { at: '3 km north of Sails' }), 'Sails / Cellar', '900 m north of House');
    const { places, kmPerUnit } = query(state, 'atlas.view', {}, options);
    const [house, cellar] = ['Sails / House', 'Sails / Cellar'].map(name => places.find(place => place.name === name));
    const drawn = (cellar.y - house.y) * kmPerUnit * 1000;
    assert.ok(Math.abs(drawn - 900) < 1, `drawn ${drawn} m from the house, not 900`);
});

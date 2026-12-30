// Where a new place lies as the story or the reader says it (capture-parts/told-place.js): outside a town a point of its own, inside one an offset from the town.
import test from 'node:test';
import assert from 'node:assert/strict';
import { command, deepFreeze, line, makeState, placeNamed, query, queryFor } from './helpers/fake-ctx.js';
import { beforeGenerate } from '../../../modules/atlas/atlas/queries.js';
import { toldAt } from '../../../modules/atlas/atlas/capture-parts/told-words.js';
import { atlasTail } from '../../../modules/atlas/atlas/note-parts/tail.js';

const road = (from, to, km) => ({ from, to, km, kind: 'road' });
// Three roads give 10 km a unit (road factor 1.25).
const PACK = {
    places: [
        { name: 'Sails', kind: 'capital', region: 'Heartland', x: 40, y: 40 }, { name: 'Sails / Lockhead', aliases: ['Lockhead'], kind: 'district', region: 'Heartland', x: 40.1, y: 40.2 },
        { name: 'Weir', kind: 'town', region: 'Heartland', x: 60, y: 40 }, { name: 'Weir / Mill', kind: 'district', region: 'Heartland', x: 60.1, y: 40 }, { name: 'Ford', kind: 'town', region: 'Heartland', x: 40, y: 60 },
    ],
    routes: [road('Sails', 'Weir', 250), road('Sails', 'Ford', 250), road('Weir', 'Ford', 353.55)],
};
const options = { pack: PACK };
const at = (state, name, more = {}) => deepFreeze({ ...state, domains: { ...state.domains, scene: { place: { name, kind: '', region: 'Heartland', ...more }, present: [] } } });
// (visits as they were sent before 30 Dec: km in a straight line, a guess some km from its town; those sent now are in map-words.test.js)
const visitOf = state => { const sent = beforeGenerate({ state, query: (name, args) => queryFor(PACK)(state, name, args) })?.commands.find(each => each.type === 'atlas.visit')?.payload; if (!sent) return undefined; const { exact, ...payload } = sent; assert.equal(exact, true); return payload; };
const go = (state, opts = options) => { const run = command(state, 'atlas.visit', visitOf(state), opts); assert.equal(run.ok, true, run.message); return run.state; };
const visit = (state, name, told, kind = '') => go(at(state, name, { kind, ...(told ? { at: told } : {}) }));
const start = () => visit(makeState(), 'Sails');
const seen = (state, name) => query(state, 'atlas.view', {}, options).places.find(place => place.name === name);
const near = (place, x, y) => assert.ok(Math.abs(place.x - x) < 1e-5 && Math.abs(place.y - y) < 1e-5, `${place.name} at ${place.x}, ${place.y}, not ${x}, ${y}`);
const edit = (state, place, more) => command(state, 'atlas.edit', { place, ...more }, options);

test('metres and km are read; anything else is not', () => {
    assert.deepEqual(['300 m', '300 metres', '300 meters', '0.3 km', '300m'].map(far => toldAt(`${far} east of Lockhead`)), Array(5).fill({ km: 0.3, way: 'e', of: 'Lockhead' }));
    assert.deepEqual(['300 miles east of X', '300 m of X', 'three km east of X', '9000 km east of X', ''].map(toldAt), Array(5).fill(null));
});

test('"about", "kilometres", a thousand and a full stop at the end are read, and the words are kept without them', () => {
    for (const words of ['about 12 km north of Sails', '~12 km north of Sails', '12 kilometres north of Sails', '12 kilometers north of Sails.', 'About 12 km north of the Sails.']) {
        const state = visit(start(), 'Copse', words, 'wild');
        near(seen(state, 'Copse'), 40, 41.2);
        assert.match(seen(state, 'Copse').told, /^12 k(?:m|ilomet(?:re|er)s) north of (?:the )?Sails$/, words);
    }
    assert.equal(toldAt('about 1,650 km west of Sails').km, 1650);
    // (a name that ends with a full stop is found with it)
    let state = visit(visit(start(), 'Old Mt.', '10 km east of Sails', 'wild'), 'Copse', '10 km north of Old Mt.', 'wild');
    near(seen(state, 'Copse'), 41, 41);
    assert.equal(seen(state, 'Copse').told, '10 km north of Old Mt.');
    state = edit(start(), 'Sails / Lockhead', { at: '1 km south of Sails.' }).state;
    assert.equal(seen(state, 'Sails / Lockhead').told, '1 km south of Sails');
});

test('a wild place lies the told way from a known one, and so does the next camp from it; words that cannot be used leave the guess', () => {
    let state = visit(start(), 'Copse', '12 km north of Sails', 'wild');
    assert.deepEqual([placeNamed(state, 'Copse').x, placeNamed(state, 'Copse').y, placeNamed(state, 'Copse').auto], [40, 41.2, undefined]);
    state = visit(state, 'Flats', '10 km west of Copse', 'wild');
    near(seen(state, 'Flats'), 39, 41.2);
    assert.deepEqual([seen(state, 'Flats').outside, seen(state, 'Flats').guessed, seen(state, 'Flats').told], [true, undefined, '10 km west of Copse']);
    const guess = placeNamed(visit(start(), 'Copse', '', 'wild'), 'Copse');
    for (const words of ['12 km north of Nowhere', 'a day north of Sails', '12 km north of Copse']) {
        const place = placeNamed(visit(start(), 'Copse', words, 'wild'), 'Copse');
        assert.deepEqual([place.x, place.y, place.auto, place.told], [guess.x, guess.y, true, undefined], words);
    }
});

test('"in town" before the distance is passed over; a thing the map has not, or only a side, puts a spot that way from the town as a guess with its words', () => {
    let state = visit(start(), 'Sails / Rag Barge', 'in town 300 m east of Lockhead', 'barge');
    near(seen(state, 'Sails / Rag Barge'), 40.13, 40.2);
    assert.deepEqual([seen(state, 'Sails / Rag Barge').told, placeNamed(state, 'Sails / Rag Barge').auto], ['300 m east of Lockhead', undefined]);
    assert.deepEqual(['in the town, 300 m east of X', 'in Sails, 300 m east of X', 'in town: 300 m east of X'].map(toldAt), Array(3).fill({ km: 0.3, way: 'e', of: 'X' }));
    state = visit(state, 'Sails / Tap House', 'in town 200 m north of the top lock', 'tavern');
    near(seen(state, 'Sails / Tap House'), 40, 40.02);
    assert.deepEqual([seen(state, 'Sails / Tap House').told, placeNamed(state, 'Sails / Tap House').auto], ['200 m north of the top lock', true]);
    state = visit(state, 'Sails / Watch', 'in town north side of the square', 'building');
    near(seen(state, 'Sails / Watch'), 40, 40.015);
    assert.deepEqual([seen(state, 'Sails / Watch').told, placeNamed(state, 'Sails / Watch').auto], ['north side of the square', true]);
    // (the reader's own words must name a place the map has)
    assert.equal(edit(state, 'Sails / Watch', { at: '200 m north of the top lock' }).ok, false);
});

test('told from a guessed camp it lies the told way, but nothing vouches for it', () => {
    let state = visit(start(), 'Copse', '', 'wild');
    const from = seen(state, 'Copse');
    state = visit(state, 'Flats', '10 km east of Copse', 'wild');
    near(seen(state, 'Flats'), from.x + 1, from.y);
    assert.deepEqual([placeNamed(state, 'Flats').auto, seen(state, 'Flats').guessed], [true, true]);
});

test('a spot in a town gets its parent and region, and its point from the town\'s own spot by its short name; a chain of three; metres come back', () => {
    let state = visit(start(), 'Sails / Rag Barge', '300 m east of Lockhead', 'barge');
    const barge = placeNamed(state, 'Rag Barge') ?? placeNamed(state, 'Sails / Rag Barge');
    assert.equal(barge.parent, placeNamed(state, 'Sails').id);
    assert.equal(barge.region, 'Heartland');
    assert.deepEqual(barge.off, { dx: 0.13, dy: 0.2 });
    assert.equal(barge.auto, undefined);
    state = visit(state, 'Sails / Eel Stairs', '150 m north of Rag Barge');
    state = visit(state, 'Sails / Net Loft', '200 metres west of Eel Stairs');
    near(seen(state, 'Sails / Net Loft'), 40.11, 40.215);
    const tail = atlasTail({ state: at(state, 'Sails / Rag Barge'), query: (name, args) => queryFor(PACK)(state, name === 'scene.place' ? 'none' : name, args), settings: () => ({}), chat: {} }).optional.join('\n');
    assert.match(tail, /Eel Stairs 150 m north · Net Loft 250 m north-west · Lockhead 300 m west/);
});

test('the same short name in two towns is the town\'s own; the town itself by a word; a spot told from a hashed one is a guess', () => {
    let state = visit(start(), 'Sails / Mill', '500 m south of the centre');
    near(seen(state, 'Sails / Mill'), 40, 39.95);
    state = visit(state, 'Sails / Bakery', '100 m east of Mill');
    near(seen(state, 'Sails / Bakery'), 40.01, 39.95);
    state = visit(state, 'Weir / Bakery', '100 m east of Mill');
    near(seen(state, 'Weir / Bakery'), 60.11, 40);
    state = visit(state, 'Sails / Attic');
    assert.equal(seen(state, 'Sails / Attic').guessed, true);
    state = visit(state, 'Sails / Roof', '50 m east of Attic');
    assert.deepEqual([seen(state, 'Sails / Roof').guessed, Boolean(placeNamed(state, 'Sails / Roof').off)], [true, true]);
});

test('in a town at most 20 km from it, however it was told; more is the guess', () => {
    const guess = seen(visit(start(), 'Sails / Barn'), 'Sails / Barn');
    for (const words of ['21 km east of Sails', '300 m east of Weir']) {
        const place = seen(visit(start(), 'Sails / Barn', words), 'Sails / Barn');
        assert.deepEqual([place.x, place.y, place.told], [guess.x, guess.y, undefined], words);
    }
    near(seen(visit(start(), 'Sails / Barn', '20 km east of Sails'), 'Sails / Barn'), 42, 40);
});

test('a spot named under its region is in no town: it lies as far as its words say, and so does the next; an old visit keeps the 20 km, and the reader can mend it', () => {
    const marsh = (state, name, told) => go(at(state, name, { kind: 'wild', region: 'Saltmarsh', at: told }));
    let state = marsh(marsh(start(), 'Saltmarsh / Ferry', '19 km west of Sails'), 'Saltmarsh / Weir-Ford', '95 km west of Saltmarsh / Ferry');
    near(seen(state, 'Saltmarsh / Ferry'), 38.1, 40);
    near(seen(state, 'Saltmarsh / Weir-Ford'), 28.6, 40);
    assert.deepEqual([seen(state, 'Saltmarsh / Weir-Ford').guessed, placeNamed(state, 'Saltmarsh / Weir-Ford').parent], [undefined, undefined]);
    // (visits as they were sent before: the region became a town, and 95 km from the ferry was thrown away)
    const old = (from, name, told) => { const run = command(from, 'atlas.visit', { name, kind: 'wild', region: 'Saltmarsh', parents: true, near: true, at: told }, options); assert.equal(run.ok, true, run.message); return run.state; };
    state = old(old(start(), 'Saltmarsh / Bank', '3 km east of Weir'), 'Saltmarsh / Ferry', '19 km west of Sails');
    state = old(state, 'Saltmarsh / Weir-Ford', '95 km west of Saltmarsh / Ferry');
    assert.equal(seen(state, 'Saltmarsh / Weir-Ford').guessed, true);
    state = old(state, 'Saltmarsh / Arch', '5 km south of Saltmarsh / Weir-Ford');
    for (const [name, words] of [['Saltmarsh / Ferry', '19 km west of Sails'], ['Saltmarsh / Weir-Ford', '95 km west of Saltmarsh / Ferry']]) {
        const run = edit(state, name, { at: words });
        assert.equal(run.ok, true, run.message);
        state = run.state;
    }
    near(seen(state, 'Saltmarsh / Weir-Ford'), 28.6, 40);
    near(seen(state, 'Saltmarsh / Arch'), 28.6, 39.5);
    state = marsh(state, 'Saltmarsh / Ridge', '55 km west of Saltmarsh / Arch');
    near(seen(state, 'Saltmarsh / Ridge'), 23.1, 39.5);
});

test('a spot is in its town\'s region, one outside in that of the town it is told from when no pack knows its own; the next visit mends the saved ones, once', () => {
    const old = (from, name, region, told) => { const run = command(from, 'atlas.visit', { name, kind: 'street', region, parents: true, near: true, ...(told ? { at: told } : {}) }, options); assert.equal(run.ok, true, run.message); return run.state; };
    let state = old(start(), 'Sails / Alley', 'Saltmarsh', '200 m east of Lockhead');
    state = old(state, 'Bluff', 'Saltmarsh', '2 km west of Alley');
    state = old(state, 'Far Ridge', 'Saltmarsh', '9 km west of Bluff');
    state = old(state, 'Kept', 'Saltmarsh', '2 km west of Sails');
    state = edit(state, 'Kept', { region: 'Mine' }).state;
    const region = name => placeNamed(state, name).region;
    assert.deepEqual(['Sails / Alley', 'Bluff'].map(region), ['Saltmarsh', 'Saltmarsh']);
    const points = JSON.stringify(query(state, 'atlas.view', {}, options).places.map(place => [place.name, place.x, place.y]));
    assert.equal(visitOf(at(state, 'Sails')).regions, true);
    state = go(at(state, 'Sails'));
    assert.deepEqual(['Sails / Alley', 'Bluff', 'Far Ridge', 'Kept'].map(region), ['Heartland', 'Heartland', 'Saltmarsh', 'Mine']);
    assert.equal(JSON.stringify(query(state, 'atlas.view', {}, options).places.map(place => [place.name, place.x, place.y])), points, 'nothing moves');
    assert.equal(visitOf(at(state, 'Sails')), undefined, 'once');
    const asked = (name, told, written) => query(state, 'atlas.spotRegion', { name, at: told, region: written }, options);
    assert.deepEqual([asked('Sails / New Lane', '', 'Saltmarsh'), asked('Copse', '3 km north of Sails', 'Saltmarsh'), asked('Copse', '3 km north of Far Ridge', 'Saltmarsh'), asked('Sails', '', 'Saltmarsh'), asked('Kept', '', 'Saltmarsh')], ['Heartland', 'Heartland', '', '', 'Mine']);
});

test('a spot at most 20 km from a pack\'s town is in its region though the story wrote another the pack knows; a name under a pack\'s region is in no town', () => {
    const pack = { ...PACK, places: [...PACK.places, { name: 'Oxford', kind: 'town', region: 'locks', x: 40, y: 80 }], regions: [{ id: 'Heartland', name: 'Heartland' }, { id: 'locks', name: 'River Locks' }] };
    const opts = { pack };
    const scene = (state, name, told) => at(state, name, { kind: 'wild', region: 'Heartland', at: told });
    const send = state => { const out = beforeGenerate({ state, query: (name, args) => queryFor(pack)(state, name, args) })?.commands.find(each => each.type === 'atlas.visit'); const run = command(state, 'atlas.visit', out.payload, opts); assert.equal(run.ok, true, run.message); return run.state; };
    const asked = (state, name, told) => query(state, 'atlas.spotRegion', { name, at: told, region: 'Heartland' }, opts);
    let state = send(scene(makeState(), 'Sails'));
    assert.deepEqual([asked(state, 'Heartland / Copse', '300 m south-west of Oxford'), asked(state, 'Heartland / Fold', '30 km south of Oxford'), asked(state, 'Copse', '2 km west of Sails')], ['River Locks', '', '']);
    // (as the scene has it then, and as a reply before this rule left it)
    for (const region of ['River Locks', 'Heartland']) {
        const next = send(at(state, 'Heartland / Copse', { kind: 'wild', region, at: '300 m south-west of Oxford' }));
        const copse = placeNamed(next, 'Heartland / Copse');
        assert.equal(copse.region, region === 'Heartland' ? 'locks' : region);
        assert.deepEqual([copse.parent, copse.told, Boolean(placeNamed(next, 'Heartland'))], [undefined, '300 m south-west of Oxford', false]);
        assert.equal(beforeGenerate({ state: next, query: (name, args) => queryFor(pack)(next, name, args) })?.commands.find(each => each.type === 'atlas.visit'), undefined, 'settled');
    }
});

test('a wild spot under a name no map knows as a town lies where its words say, before and after a town was made up for it; a building there keeps its town', () => {
    let state = visit(start(), 'Eastern Flats / Bluff', '400 m south of Weir', 'wild');
    near(seen(state, 'Eastern Flats / Bluff'), 60, 39.96);
    assert.deepEqual([placeNamed(state, 'Eastern Flats / Bluff').parent, Boolean(placeNamed(state, 'Eastern Flats'))], [undefined, false]);
    // (as it was: the visit made a town "Eastern Flats" by the last place, and 8 km from Weir was too far from it)
    const run = command(start(), 'atlas.visit', { name: 'Eastern Flats / Bluff', kind: 'wild', region: 'Heartland', parents: true, near: true, at: '400 m south of Weir' }, options);
    assert.ok(placeNamed(run.state, 'Eastern Flats'));
    state = visit(run.state, 'Eastern Flats / Hollow', '8 km west of Weir', 'wild');
    near(seen(state, 'Eastern Flats / Hollow'), 59.2, 40);
    assert.equal(seen(state, 'Eastern Flats / Hollow').guessed, undefined);
    const mended = edit(state, 'Eastern Flats / Bluff', { at: '400 m south of Weir' });
    assert.equal(mended.ok, true, mended.message);
    near(seen(mended.state, 'Eastern Flats / Bluff'), 60, 39.96);
    assert.ok(placeNamed(visit(start(), 'Newtown / Inn', '3 km south of Weir', 'building'), 'Newtown / Inn').parent);
    assert.ok(placeNamed(visit(start(), 'Weir / Orchard', '300 m south of Weir', 'wild'), 'Weir / Orchard').parent, 'a real town keeps its fields');
});

test('a told spot follows its town and its ward when a pack moves them; a saved one with no told offset is drawn as before', () => {
    let state = visit(visit(start(), 'Sails / Rag Barge', '300 m east of Lockhead'), 'Sails / Attic');
    state = visit(state, 'Sails / Mill', '500 m south of the centre');
    // (the whole pack moved, so its scale is the same)
    const moved = { ...PACK, places: PACK.places.map(place => ({ ...place, x: place.x + 10, y: place.y - 30 })) };
    const view = query(state, 'atlas.view', {}, { pack: moved }).places;
    near(view.find(place => place.name === 'Sails / Rag Barge'), 50.13, 10.2);
    near(view.find(place => place.name === 'Sails / Mill'), 50, 9.95);
    const attic = seen(state, 'Sails / Attic');
    near(view.find(place => place.name === 'Sails / Attic'), attic.x + 10, attic.y - 30);
});

test('a place with a point, a pack\'s place and a room of a town are never moved by the story, and `at` alone sends no visit', () => {
    let state = visit(start(), 'Copse', '12 km north of Sails', 'wild');
    const again = at(state, 'Copse', { kind: 'wild', at: '50 km south of Sails' });
    assert.equal(visitOf(again), undefined);
    assert.equal(visitOf(at(state, 'Weir', { at: '1 km north of Sails' })).at, undefined, 'a pack\'s point stands');
    assert.equal(visitOf(at(state, 'Copse — Tent', { at: '1 km north of Sails' }))?.at, undefined);
    const run = command(state, 'atlas.visit', { name: 'Weir', parents: true, near: true, at: '1 km north of Sails' }, options);
    assert.equal(placeNamed(run.state, 'Weir').x, undefined);
    // (no point can be given: the visit is still sent once only)
    const bare = { pack: { places: [], routes: [] } };
    state = go(at(makeState(), 'Copse', { at: '12 km north of Nowhere' }), bare);
    assert.equal(visitOf(at(state, 'Copse', { at: '12 km north of Nowhere' })), undefined);
});

test('the reader moves a guessed, a told or a pack\'s place; the point is known and the words stay; x, y take them away', () => {
    let state = visit(visit(start(), 'Copse', '', 'wild'), 'Sails / Attic');
    let run = edit(state, 'Copse', { at: '12 km north of Sails' });
    assert.equal(run.ok, true);
    near(seen(run.state, 'Copse'), 40, 41.2);
    assert.deepEqual([seen(run.state, 'Copse').guessed, seen(run.state, 'Copse').told], [undefined, '12 km north of Sails']);
    run = edit(run.state, 'Sails / Attic', { at: '250 m south of Lockhead' });
    near(seen(run.state, 'Sails / Attic'), 40.1, 40.175);
    assert.equal(seen(run.state, 'Sails / Attic').guessed, undefined);
    run = edit(run.state, 'Sails / Lockhead', { at: '1 km west of Sails' });
    near(seen(run.state, 'Sails / Lockhead'), 39.9, 40);
    run = edit(run.state, 'Copse', { x: 5, y: 6 });
    const copse = placeNamed(run.state, 'Copse');
    assert.deepEqual([copse.x, copse.y, copse.told, copse.off], [5, 6, undefined, undefined]);
    state = edit(run.state, 'Sails / Attic', { x: null, y: null }).state;
    assert.deepEqual([placeNamed(state, 'Sails / Attic').off, placeNamed(state, 'Sails / Attic').told], [undefined, undefined]);
});

test('a refusal says why, and changes nothing', () => {
    let state = visit(visit(start(), 'Copse', '12 km north of Sails', 'wild'), 'Flats', '1 km east of Copse', 'wild');
    state = visit(state, 'Sails / Attic');
    const refuse = (place, words, why) => { const run = edit(state, place, { at: words }); assert.equal(run.ok, false, words); assert.match(run.message, why); assert.equal(run.state, state); };
    refuse('Copse', 'up the hill', /cannot be read as where a place lies/);
    refuse('Copse', '3 km east of Atlantis', /no place called "Atlantis"/);
    refuse('Sails / Attic', '25 km east of Sails', /25 km from Sails: a place in the town lies at most 20 km/);
    refuse('Copse', '1 km east of Copse', /cannot be told from itself/);
    refuse('Copse', '1 km east of Flats', /Flats is itself told from Copse/);
    refuse('Sails', '1 km east of Attic', /Sails \/ Attic is itself told from Sails/);
    refuse('Copse', 'x'.repeat(121), /at most 120 characters/);
    assert.equal(edit(state, 'Copse', { at: ' ' }).ok, false, 'a blank changes nothing');
    assert.match(edit(state, 'Copse', { at: '1 km east of Sails', x: 1, y: 2 }).message, /not both/);
});

test('a renamed anchor breaks nothing: the old name still finds it, and a loop through it is still seen', () => {
    let state = visit(visit(start(), 'Copse', '12 km north of Sails', 'wild'), 'Flats', '1 km east of Copse', 'wild');
    state = edit(state, 'Copse', { name: 'Willow Wood' }).state;
    assert.equal(seen(state, 'Flats').told, '1 km east of Copse');
    assert.equal(edit(state, 'Willow Wood', { at: '1 km west of Flats' }).ok, false);
    const run = edit(state, 'Flats', { at: '2 km east of Copse' });
    near(seen(run.state, 'Flats'), 40.2, 41.2);
});

test('a wild place told without at: is asked for each turn until a landmark line says where it lies; the reminder ends the places line', () => {
    const tail = (state, name, feature) => atlasTail({ state: at(state, name), query: (query_, args) => queryFor(PACK)(state, query_ === 'scene.place' ? 'none' : query_, args), settings: () => ({}), chat: {}, ...(feature ? { feature } : {}) }).optional.join('\n');
    const guessed = visit(start(), 'Copse', '', 'wild');
    assert.match(tail(guessed, 'Copse'), /^The map does not know where Copse lies\. Write \+ landmark Copse once[^\n]*\(Sails, (?:Weir, Ford|Ford, Weir)\)\. The form: at: 5 km east of Sails\.$/m);
    assert.doesNotMatch(tail(guessed, 'Copse', () => false), /does not know/);
    // (a place told from a guess is asked for with places the map knows; a building is not asked for)
    assert.match(tail(visit(guessed, 'Hollow', '3 km east of Copse', 'wild'), 'Hollow'), /where Hollow lies[^\n]*\(Sails, /);
    assert.doesNotMatch(tail(visit(start(), 'Old Cellar', '', 'cellar'), 'Old Cellar'), /does not know/);
    for (const words of ['[12] km [north] of [Sails]', '12 km north of the Sails.']) {
        const got = line(guessed, `+ landmark Copse | at: ${words}`, { ...options, carrier: { rules: ['placeAt'] } }).state;
        assert.doesNotMatch(tail(got, 'Copse'), /does not know/, words);
    }
    const told = line(guessed, '+ landmark Copse | at: 12 km north of Sails', { ...options, carrier: { rules: ['placeAt'] } }).state;
    assert.doesNotMatch(tail(told, 'Copse'), /does not know/);
    assert.match(tail(told, 'Copse'), /Where places lie from Copse[^\n]* must say at: how far and which way from a known one\.$/m);
    assert.doesNotMatch(tail(visit(start(), 'Ridge', '3 km east of Sails', 'wild'), 'Ridge'), /does not know/);
    assert.doesNotMatch(tail(start(), 'Sails'), /does not know/);
    assert.doesNotMatch(tail(visit(start(), 'Sails / Attic', '', 'house'), 'Sails / Attic'), /does not know/);
});

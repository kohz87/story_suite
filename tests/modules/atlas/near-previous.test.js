// A new place the story names without a way to it goes beside where the story just was, not the middle of its region, and a region's
// pack id and the story's name for it are one region (owner, 18 Dec: a culvert 20 km from Ninebarge Crossing was drawn in the capital, and
// the map opened on a layer without the pack's towns). parent-parts/settle.js looseSpot, region-key.js, map-parts/view.js.
import test from 'node:test';
import assert from 'node:assert/strict';

import { part } from '../../../modules/atlas/atlas/index.js';
import { at, command, lines, makeState, query, replay } from './helpers/fake-ctx.js';

const PACK = {
    places: [
        { name: 'Capital', region: 'heartland', kind: 'city', x: 40, y: 40 },
        { name: 'Ninebarge', region: 'heartland', kind: 'town', x: 35, y: 65 },
        { name: 'Hamlet', region: 'vale-region', kind: 'village', x: 10, y: 10 },
    ],
    routes: [],
    regions: [{ id: 'heartland', name: 'The Heartland' }, { id: 'vale-region', name: 'Vale', aliases: ['Vale Country'] }],
};
const opts = { pack: PACK };
const named = (state, name) => Object.values(state.domains.atlas.places).find(place => place.name === name);
const near = (place, point) => Math.hypot(place.x - point.x, place.y - point.y);

// Three rooms of the capital the story filed under the region's name, then the pack town it travelled to.
function travelled() {
    const runs = [];
    let state = makeState();
    for (const payload of [
        ...['Capital / Cellar', 'Capital / Net-Shed', 'Capital / Garret'].map(name => ({ name, region: 'The Heartland', parents: true, near: true })),
        { name: 'Ninebarge', parents: true, near: true },
    ]) {
        const run = command(state, 'atlas.visit', payload, opts);
        assert.ok(run.ok, run.message);
        runs.push(run);
        state = run.state;
    }
    return { state, runs };
}

test('a new place on the road out of the last town goes beside that town, its made parent too; a visit without near keeps the region middle', () => {
    const { state, runs } = travelled();
    const visit = { name: 'Ford Road / Culvert', region: 'The Heartland', kind: 'wild', parents: true };
    const now = command(state, 'atlas.visit', { ...visit, near: true }, opts);
    assert.ok(now.ok, now.message);
    const road = named(now.state, 'Ford Road'), culvert = named(now.state, 'Ford Road / Culvert');
    assert.ok(near(road, { x: 35, y: 65 }) <= 0.51, `made parent beside Ninebarge: ${road.x},${road.y}`);
    assert.ok(near(culvert, road) <= 0.51, 'the culvert beside its road');
    assert.equal(culvert.parent, road.id);
    // Recorded before near: the old order, the middle of the places filed under the region's name (the capital's rooms).
    const old = command(state, 'atlas.visit', visit, opts);
    assert.ok(near(named(old.state, 'Ford Road'), { x: 40, y: 40 }) <= 1, 'old visit: region middle');
    // Replay gives the same atlas, both ways.
    assert.deepEqual(replay(makeState(), [...runs, now]), now.state);
    assert.deepEqual(replay(makeState(), [...runs, old]), old.state);
});

test('a place in another region than the last one goes to the middle of its own region, the pack\'s places counted by their region id', () => {
    const { state } = travelled();
    const mill = command(state, 'atlas.visit', { name: 'Lone Mill', region: 'Vale Country', parents: true, near: true }, opts);
    assert.ok(mill.ok, mill.message);
    assert.ok(near(named(mill.state, 'Lone Mill'), { x: 10, y: 10 }) <= 0.51, 'beside the pack\'s Vale places, not Ninebarge');
    // No region given: beside the last place.
    const stone = command(state, 'atlas.visit', { name: 'Standing Stone', parents: true, near: true }, opts);
    assert.ok(near(named(stone.state, 'Standing Stone'), { x: 35, y: 65 }) <= 0.51);
});

test('the map has one layer for a region, whether a place carries the pack\'s id or the story\'s name, named as the pack names it', () => {
    const { state } = travelled();
    const here = { ...state, domains: { ...state.domains, scene: { place: { name: 'Capital / Cellar', region: 'The Heartland' }, present: [] } } };
    const view = query(here, 'atlas.view', {}, opts);
    assert.deepEqual(view.layers.map(layer => [layer.id, layer.name]), [['region:heartland', 'The Heartland'], ['region:vale-region', 'Vale']]);
    assert.equal(view.layer, 'region:heartland');
    const opening = view.places.filter(place => place.layer === view.layer).map(place => place.name).sort();
    assert.deepEqual(opening, ['Capital', 'Capital / Cellar', 'Capital / Garret', 'Capital / Net-Shed', 'Ninebarge']);
    // Without the packs' regions the spellings stay apart (nothing to join them by).
    const bare = query(here, 'atlas.view', {}, { pack: { ...PACK, regions: [] } });
    assert.equal(bare.layers.length, 3);
    // Story Block's ss.map props join them too.
    assert.deepEqual(query(here, 'atlas.map', {}, opts).layers.map(layer => [layer.id, layer.name]), [['heartland', 'The Heartland'], ['vale-region', 'Vale']]);
});

test('a return to a place the map has is sent as a visit, so the next new place goes beside where the story is, not the newest place written', () => {
    const { state: there } = travelled();
    // Trips off, so the rest-days mark is not in the way; the scene back in the capital's cellar.
    const view = state => ({ state, feature: id => id !== 'story-director.trip', query: (name, args) => (name === 'scene.place' ? { ...state.domains.scene.place } : name === 'packs.content' ? structuredClone(PACK[args?.kind] ?? []) : undefined) });
    let state = lines(at(there, 'Capital / Cellar', { region: 'The Heartland' }), '+ landmark Far Tower | at: 5 km north of Ninebarge', opts).state;
    const out = part.hooks.beforeGenerate(view(state));
    assert.deepEqual(out.commands.map(item => [item.type, item.payload.name, item.payload.near]), [['atlas.visit', 'Capital / Cellar', true]]);
    const back = command(state, 'atlas.visit', out.commands[0].payload, opts);
    assert.equal(back.state.domains.atlas.here, named(back.state, 'Capital / Cellar').id);
    assert.equal(part.hooks.beforeGenerate(view(back.state)), undefined, 'sent once');
    const alley = command(back.state, 'atlas.visit', { name: 'Back Alley', region: 'The Heartland', parents: true, near: true }, opts).state;
    assert.ok(near(named(alley, 'Back Alley'), named(alley, 'Capital / Cellar')) <= 0.51, 'beside the cellar, not Ninebarge or the Far Tower');
    // here is a place id; one a middle delete took away is read as none (the newest visited place stands in), never refused
    const bad = structuredClone(alley.domains.atlas);
    bad.here = 7;
    assert.match(part.domains.atlas.validate(bad).join(' '), /atlas.here is a place id/);
    const gone = structuredClone(alley);
    gone.domains.atlas.here = 'pl_gone0000';
    assert.deepEqual(part.domains.atlas.validate(gone.domains.atlas), []);
    const after = command(gone, 'atlas.visit', { name: 'Fish Steps', region: 'The Heartland', parents: true, near: true }, opts);
    assert.ok(after.ok, after.message);
    assert.ok(Number.isFinite(named(after.state, 'Fish Steps').x));
});

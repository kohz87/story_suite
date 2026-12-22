// Travel times beside a river and over open country (owner, 22 Dec: Thousand Sails to Oxbow Court is 5 days on foot, not 1 and not 3): which water
// routes have a bank road, on the shipped Arsveil-Type0 pack; the scale of an estimate; the narrator's line; the old rules a stored step asks by.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { rng } from '../../../core/commands/rng.js';
import { boatOnly, hasBankRoad } from '../../../modules/atlas/atlas/bank-road.js';
import { TAIL_BUDGET } from '../../../modules/atlas/atlas/note-parts/grammar.js';
import { routesLine } from '../../../modules/atlas/atlas/note.js';
import { travelTime } from '../../../modules/atlas/atlas/travel.js';
import { planTrip } from '../../../modules/atlas/atlas/trip.js';
import { packWorld, worldOf } from '../../../modules/atlas/atlas/world.js';
import { roadsOf, travelOf } from '../../../modules/cast/cast/entries.js';
import { pulseCommand } from '../../../modules/world/pulse/effects.js';
import { entry } from '../cast/cast/helpers.js';
import { WORLD, withScene } from '../time/tracker/initiative.helpers.js';
import { makeState, runCommand, story } from '../time/tracker/helpers/fake-ctx.js';

const { content } = JSON.parse(readFileSync(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
const EMPTY = { places: {}, routes: {}, keys: {}, focus: null };
const worldFor = (given, atlas = EMPTY) => worldOf(atlas, packWorld((name, { kind }) => structuredClone(given[kind] ?? [])));
const CAMP = { id: 'pl_00000001', name: 'Willow Camp', region: '', kind: 'camp', x: 40.3, y: 40, discovered: true };
const arsveil = worldFor({ ...content, places: [...content.places, { ...CAMP, id: undefined }] });
const days = (from, to, options) => travelTime(arsveil, from, to, options)?.days;
const river = extra => ({ kind: 'river', ...extra });

test('a river has a bank road unless the pack says boats only or calls it a ferry; a lake, a ferry and the sea have none', () => {
    const words = note => boatOnly({ note });
    assert.deepEqual(['code W; levee road; barge 30-45 km/day', 'code W; levee road; chain ferry across the head', 'code L; no full barges; floodplain road beside it', 'code W', ''].map(words), [false, false, false, false, false]);
    assert.deepEqual(['code W; boat only, no levee road', 'boats only', 'no towpath', 'code W; the ferry carries horses and wagons'].map(words), [true, true, true, true]);
    assert.equal(boatOnly({ corridor: 'Mirage Ferry', note: 'code W' }), true);
    assert.equal(boatOnly({ corridor: 'Mirage Ferry', note: 'levee road' }), false);
    assert.equal(boatOnly({}), false);
    for (const kind of ['river', 'canal', 'stream', 'River road']) assert.equal(hasBankRoad({ kind }), true, kind);
    for (const kind of ['lake', 'river ferry', 'barge canal', 'sea lane', 'ocean', 'air route', 'road', '']) assert.equal(hasBankRoad({ kind }), false, kind);
    assert.equal(hasBankRoad(river({ boatOnly: true })), false);
    // In the shipped pack: these three are for boats, every other river has its road.
    const name = id => arsveil.find(id).name;
    const rivers = arsveil.routes.filter(route => route.kind === 'river');
    assert.equal(rivers.length, 25);
    assert.deepEqual(rivers.filter(route => !hasBankRoad(route)).map(route => [name(route.from), name(route.to)].sort().join(' - ')).sort(), ['Barak Freeport - Belisar', 'Bluewatch Village - Glassdock', 'Lowmarket Reach - Mirage City']);
});

test('Thousand Sails to Oxbow Court, 95 km of river: 5 days on foot, 3 riding or by boat, 5.5 by wagon; by the old rule 3 for all', () => {
    const go = mode => days('Thousand Sails', 'Oxbow Court', { mode });
    assert.deepEqual(['foot', 'ride', 'wagon', 'boat'].map(go), [5, 3, 5.5, 3]);
    assert.deepEqual(['foot', 'ride', 'wagon', 'boat'].map(mode => days('Thousand Sails', 'Oxbow Court', { mode, old: true })), [3, 3, 3, 3]);
    const walk = travelTime(arsveil, 'Thousand Sails', 'Oxbow Court');
    assert.deepEqual([walk.source, walk.km, walk.banks], ['routes', 95, walk.hops]);
    assert.equal(travelTime(arsveil, 'Thousand Sails', 'Oxbow Court', { mode: 'boat' }).banks, undefined);
    // Boats only: on foot it still goes by boat. A route with its own hours keeps them.
    const boats = worldFor({ places: content.places, routes: content.routes.filter(route => route.from === 'Glassdock' && route.to === 'Bluewatch Village') });
    assert.equal(travelTime(boats, 'Glassdock', 'Bluewatch Village').activeDays, 13);
    assert.equal(travelTime(boats, 'Glassdock', 'Bluewatch Village').banks, undefined);
    const timed = worldFor({ places: content.places, routes: [{ from: 'Oxbow Court', to: 'Thousand Sails', kind: 'river', km: 95, hours: 12 }] });
    assert.deepEqual([travelTime(timed, 'Oxbow Court', 'Thousand Sails').days, travelTime(timed, 'Oxbow Court', 'Thousand Sails').banks], [0.5, undefined]);
    // A modern map has no pace for a horse or a cart: the ferry, as before; on foot, a walk.
    const modern = mode => travelTime(arsveil, 'Thousand Sails', 'Oxbow Court', { mode, map: { era: 'modern' } });
    assert.deepEqual(['ride', 'wagon'].map(mode => modern(mode).days), ['ride', 'wagon'].map(mode => travelTime(arsveil, 'Thousand Sails', 'Oxbow Court', { mode, old: true, map: { era: 'modern' } }).days));
    assert.ok(modern('foot').days > modern('ferry').days);
    // The sea is as it was.
    assert.equal(travelTime(arsveil, 'Marisk', 'Tidesong Town').banks, undefined);
});

test('a camp with no road measures by the pack roads\' scale: 5 days to Oxbow Court, not 1; a scale the reader set wins', () => {
    const trip = travelTime(arsveil, 'Willow Camp', 'Oxbow Court');
    assert.deepEqual([trip.source, trip.days, trip.text], ['map', 5, '≈ 5 days']);
    assert.deepEqual([days('Willow Camp', 'Oxbow Court', { map: { kmPerUnit: '1' } }), days('Willow Camp', 'Oxbow Court', { map: { kmPerUnit: 1 }, old: true })], [5, 1]);
    assert.equal(days('Willow Camp', 'Oxbow Court', { map: { kmPerUnit: '4' } }), days('Willow Camp', 'Oxbow Court', { map: { kmPerUnit: '4' }, old: true }));
    // Too few roads to tell a scale: the setting's, as before.
    const bare = worldFor({ places: [{ name: 'A', x: 0, y: 0 }, { name: 'B', x: 30, y: 0 }], routes: [] });
    assert.equal(travelTime(bare, 'A', 'B').days, 2);
});

test('the narrator is told both times on a river, one on a road, in the line\'s old room', () => {
    const line = routesLine(arsveil, 'Thousand Sails', { map: {} });
    assert.match(line, /Oxbow Court \(north\) by river, 3 days by boat, 5 on foot(?: ·|\.)/);
    assert.ok(line.length <= TAIL_BUDGET * 4, `${line.length} characters`);
    const near = worldFor({ places: [{ name: 'A', x: 0, y: 0 }, { name: 'B', x: 1, y: 0 }], routes: [{ from: 'A', to: 'B', kind: 'river', km: 8 }] });
    assert.equal(routesLine(near, 'A', { map: {} }), 'Routes from A: B (east) by river, 0.5 day.', 'the same both ways: said once');
    assert.doesNotMatch(routesLine(arsveil, 'Glassdock', { map: {} }), /Bluewatch Village[^·]*on foot/, 'boats only: one time');
    assert.doesNotMatch(routesLine(arsveil, 'Thousand Sails', { map: { era: 'modern' } }), /on foot/);
});

test('a planned trip takes the bank road at its own pace, a mount at its own; mid-river it reads the map again; the old rule goes by boat', () => {
    const id = name => arsveil.find(name).id;
    const plan = (from, extra) => planTrip(arsveil, { from, to: id('Oxbow Court'), mode: 'foot', at: 0, ...extra }).legs.map(leg => [leg.km, leg.days]);
    const start = { node: id('Thousand Sails') };
    assert.deepEqual(plan(start), [[95, 5]]);
    assert.deepEqual(plan(start, { old: true }), [[95, 3]]);
    assert.deepEqual(plan(start, { mode: 'ride', pace: 25 }), [[95, 4]]);
    assert.deepEqual(plan(start, { mode: 'boat' }), [[95, 3]]);
    const half = { road: { from: 'Thousand Sails', to: 'Oxbow Court', km: 95, kind: 'river', along: 35 } };
    assert.deepEqual([plan(half), plan(half, { old: true })], [[[95, 3]], [[95, 2]]]);
    const boats = { road: { from: 'Glassdock', to: 'Bluewatch Village', km: 440, kind: 'river', along: 370 } };
    assert.equal(planTrip(arsveil, { from: boats, to: id('Bluewatch Village'), mode: 'foot', at: 0 }).legs[0].days, 2, '70 km by boat: no road beside it');
});

test('off-screen people: new pulse steps ask by the new times, a step stored with reach 1 to 3 by the old ones', () => {
    const query = (name, { from, to, old = false }) => (name === 'atlas.travel' ? travelTime(arsveil, from, to, { old }) : null);
    assert.deepEqual([roadsOf(query)('Oxbow Court', 'Thousand Sails'), roadsOf(query, { old: true })('Oxbow Court', 'Thousand Sails')], [5, 3]);
    assert.deepEqual([travelOf(query)('Willow Camp', 'Oxbow Court'), travelOf(query, { old: true })('Willow Camp', 'Oxbow Court')], [5, 1]);
    const base = withScene(story(WORLD, makeState()), { present: ['Elula', 'Bram'] });
    const ann = { name: 'Ann', pack: 'ersveil', id: 'ann', alive: true, met: null, where: 'Oxbow Court', since: 0 };
    const state = { ...base, domains: { ...base.domains, cast: { people: { 'ersveil:ann': ann } } } };
    const asked = reach => {
        const seen = new Set();
        const answers = {
            'atlas.travel': args => { seen.add(args.old === true); return null; },
            'packs.content': args => (args.kind === 'cast' ? [entry('ann', { name: 'Ann', start: { place: 'Oxbow Court', goal: 'Work.', routine: '' } })] : []),
            'atlas.place': args => ({ id: args.name, name: args.name, kind: 'town' }),
        };
        for (let seed = 1; seed <= 5; seed += 1) {
            const roll = (ctx, given) => pulseCommand({ ...ctx, rng: rng(seed), query: (name, args) => (answers[name] ? answers[name](args) : ctx.query(name, args)) }, given);
            assert.equal(runCommand(state, roll, { at: seed, pulse: 2, age: 1, reach }).ok, true);
        }
        return [...seen];
    };
    assert.deepEqual([1, 2, 3, 4].map(asked), [[true], [true], [true], [false]]);
});

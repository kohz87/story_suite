// The way to a far place just named, told before the party sets out (note-parts/way-line.js; owner, 23 Dec: the narrator made up a road of its own).
import test from 'node:test';
import assert from 'node:assert/strict';

import { part } from '../../../modules/atlas/atlas/index.js';
import { WAY_TAIL_BUDGET } from '../../../modules/atlas/atlas/note.js';
import { command, deepFreeze, line, makeState, queryFor } from './helpers/fake-ctx.js';

const road = (from, to, km, kind = 'road') => ({ from, to, km, kind });
const spot = (name, x, y, more = {}) => ({ name, kind: 'village', x, y, ...more });
// Pellwick – Cold Post 35 – Fen Barrow 55 – Hazel Reach 60 – Tarnow Village 100; past it a long row of hamlets; Osk is beside Pellwick.
const ROW = ['Ashby', 'Birkton', 'Corley', 'Dunmere', 'Elmstead', 'Farrowby', 'Gorsefield', 'Hartwell', 'Inglewood', 'Kettleby'];
const PACK = {
    places: [
        spot('Pellwick', 0, 0, { kind: 'city' }), spot('Pellwick / Hay Yard', 0, 0.1, { kind: 'yard' }), spot('Cold Post', 3, 0, { kind: 'outpost' }), spot('Fen Barrow', 8, 0),
        spot('Hazel Reach', 14, 0), spot('Tarnow Village', 24, 0), spot('Tarnow Village / Net Loft', 24, 0.1, { kind: 'building' }), spot('Osk', 0, 5),
        spot('Lone Keep', 50, 50, { kind: 'fort' }), spot('Sealed Vault', 3, 9, { hidden: true }), spot('Beyond', 3, 12), spot('Deep Hall', 8, 1, { layer: 'underground' }),
        ...ROW.map((name, n) => spot(name, 30 + 5 * n, 0)),
    ],
    routes: [
        road('Pellwick', 'Cold Post', 35), road('Cold Post', 'Fen Barrow', 55), road('Fen Barrow', 'Hazel Reach', 60), road('Hazel Reach', 'Tarnow Village', 100), road('Pellwick', 'Osk', 50),
        road('Cold Post', 'Sealed Vault', 40), road('Sealed Vault', 'Beyond', 40), road('Fen Barrow', 'Deep Hall', 5, 'stair'),
        ...ROW.map((name, n) => road(n ? ROW[n - 1] : 'Tarnow Village', name, 50)),
    ],
};
const WAGON = { 'mounts.list': () => [{ kind: 'horse', pace: 28 }, { kind: 'wagon', pace: 30 }], 'mounts.pace': () => ({ pace: 28, short: 0, slowest: 'Bay' }) };
const HORSES = { 'mounts.list': () => [{ kind: 'horse', pace: 28 }], 'mounts.pace': () => ({ pace: 28, short: 0, slowest: 'Bay' }) };
const T0 = 1_000_000;

const inPlace = (state, place, minutes = T0) => deepFreeze({ ...state, domains: { ...state.domains, scene: { place: { name: place, kind: '', region: '' }, present: [] }, director: { time: { minutes }, threads: {} } } });
function tail(said, { reply = '', place = 'Pellwick / Hay Yard', state = makeState({ place }), minutes = T0, extra = {}, settings = {}, feature } = {}) {
    const now = inPlace(state, place, minutes);
    return part.context.tail({ state: now, query: (name, args) => queryFor(PACK, extra)(now, name, args), settings: () => settings, ...(feature ? { feature } : {}), chat: { length: 3, lastUser: said, lastReply: reply } }).optional;
}
const way = (said, options) => tail(said, options).find(text => text.startsWith('The way from')) ?? '';

test('the way to a far place is told stop by stop at the party\'s pace, after the routes and before where places lie', () => {
    assert.equal(way('How do we get to Tarnow Village?', { extra: WAGON }), 'The way from Pellwick to Tarnow Village by wagon, by these stops in this order and no other road: '
        + 'Cold Post 2 days, then Fen Barrow 3.5 days, then Hazel Reach 4.5 days, then Tarnow Village 7 days; 17 days in all.');
    assert.match(way('To Tarnow Village.'), /^The way from Pellwick to Tarnow Village on foot, /);
    assert.match(way('To Tarnow Village.', { extra: HORSES }), /^The way from Pellwick to Tarnow Village riding, /);
    assert.match(way('To Tarnow Village.', { settings: { map: { era: 'modern' } } }), /by car, .*Cold Post 30 min/);
    const heads = tail('To Tarnow Village.').map(text => text.split(' ')[0]);
    assert.deepEqual(heads.filter(word => ['Routes', 'The', 'Where'].includes(word)), ['Routes', 'The', 'Where']);
    assert.match(way('Well?', { reply: 'The corporal nods. "It is far to Tarnow Village."' }), /to Tarnow Village/, 'the last reply names it too');
});

test('a trip set out afterwards has the same stops, times and days', () => {
    for (const [by, extra] of [['wagon', WAGON], ['riding', HORSES], ['foot', {}]]) {
        const said = way('To Tarnow Village.', { extra });
        const marked = command(inPlace(makeState(), 'Pellwick / Hay Yard'), 'atlas.mark', { tripRest: true }, { pack: PACK, extra }).state;
        const out = line(marked, `~ trip Tarnow Village | by: ${by}`, { pack: PACK, extra, time: T0, carrier: { rules: ['bankPace'] } });
        assert.ok(out.ok, out.message);
        // (the half hour from the yard into town is a stage of the trip's; the line begins at the town, as the estimates do)
        const [walk, ...legs] = Object.values(out.state.domains.atlas.trips)[0].legs;
        assert.deepEqual([walk.to, walk.arrive - walk.start], ['Pellwick', 30]);
        const days = n => `${Math.round(n * 100) / 100} ${n <= 1 ? 'day' : 'days'}`;
        assert.ok(said.includes(`${legs.map(leg => `${leg.to} ${days(leg.days)}`).join(', then ')}; ${days((legs.at(-1).arrive - walk.arrive) / 1440)} in all.`), `${by}: ${said}`);
    }
});

test('none for a neighbour by road, the same town, a hidden place or a way through one, another plane, or a place no road leads to', () => {
    for (const name of ['Cold Post', 'Osk', 'Pellwick', 'Sealed Vault', 'Beyond', 'Deep Hall', 'Lone Keep', 'Nowhere']) assert.equal(way(`We ask for ${name}.`), '', name);
    assert.equal(way('We ride on.'), '');
    assert.equal(way('To Tarnow Village.', { place: 'Tarnow Village / Net Loft' }), '');
    assert.equal(way('To Tarnow Village.', { place: 'An Unknown Copse' }), '');
});

test('none to a point the map only guessed', () => {
    const base = inPlace(makeState(), 'Pellwick');
    const told = line(base, '+ route Hazel Reach — Mossend | days: 1 | kind: road', { pack: PACK }).state;
    const mossend = Object.values(told.domains.atlas.places).find(place => place.name === 'Mossend');
    const guessed = structuredClone(told);
    Object.assign(guessed.domains.atlas.places[mossend.id], { x: 15, y: 1, auto: true });
    assert.equal(way('To Mossend.', { state: deepFreeze(guessed), place: 'Pellwick' }), '');
});

test('at most two ways, the reader\'s first, in the line\'s room; a long one keeps the first stops and the end and counts the rest', () => {
    const two = way('To Hazel Reach, or Fen Barrow?', { reply: 'They speak of Tarnow Village.' });
    assert.match(two, /^The way from Pellwick to Hazel Reach .* · To Fen Barrow: Cold Post 2 days, then Fen Barrow 3 days; 5 days in all\.$/);
    assert.doesNotMatch(two, /Tarnow/);
    const long = way('To Kettleby.');
    assert.match(long, /: Cold Post 2 days, then .*, then \d+ more stops, then Kettleby \d/);
    for (const text of [two, long, way('To Kettleby or Inglewood.')]) assert.ok(text.length <= WAY_TAIL_BUDGET * 4, `${text.length}: ${text}`);
});

test('while a trip is on, its own stops ahead are left to its line; another place is told from the road', () => {
    const marked = command(inPlace(makeState(), 'Pellwick'), 'atlas.mark', { tripRest: true }, { pack: PACK }).state;
    const state = line(marked, '~ trip Hazel Reach | by: foot', { pack: PACK, time: T0, carrier: { rules: ['bankPace'] } }).state;
    const on = { state, place: 'Pellwick', minutes: T0 + 1440 };
    assert.equal(way('How far is Hazel Reach? And Fen Barrow?', on), '');
    assert.match(way('Is Tarnow Village beyond it?', on), /^The way from the road between Pellwick and Cold Post to Tarnow Village on foot, .*: Cold Post 1 day, then Fen Barrow/);
    assert.match(way('How far is Hazel Reach?', { ...on, feature: id => id !== 'story-director.trip' }), /^The way from Pellwick to Hazel Reach/, 'trips switched off: no line of theirs tells it');
});

test('nothing is stored', () => {
    const state = makeState({ place: 'Pellwick' });
    const before = JSON.stringify(state);
    way('To Tarnow Village.', { state, place: 'Pellwick' });
    assert.equal(JSON.stringify(state), before);
});

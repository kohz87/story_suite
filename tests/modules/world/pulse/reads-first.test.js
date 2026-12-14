// The pulse reads the director's domain and opens it only to write: every roll is the one it made when it opened the domain first.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { rng } from '../../../../core/commands/rng.js';
import { pulseCommand, resultsOf } from '../../../../modules/world/pulse/effects.js';
import { WORLD, withScene } from '../../time/tracker/initiative.helpers.js';
import { makeState, runCommand, story } from '../../time/tracker/helpers/fake-ctx.js';

const scene = present => withScene(story(WORLD, makeState()), { present });
const openedFirst = ctx => ({ ...ctx, read: name => (name === 'director' ? null : ctx.read(name)) });
const run = (state, seed, shape, payload = {}, host = {}) => runCommand(state, (ctx, given) => pulseCommand(shape({ ...ctx, rng: rng(seed) }), given), { at: seed % 9, ...payload }, host);

test('every roll and its stored results are those of opening the domain first, reply after reply', () => {
    const kinds = new Set();
    for (const present of [['Elula', 'Bram'], [], ['Astra']]) for (const payload of [{}, { pulse: 2, age: 1, reach: 3, unseen: 1 }]) {
        let state = scene(present);
        for (let seed = 1; seed <= 80; seed += 1) {
            const now = run(state, seed, ctx => ctx, payload);
            const before = run(state, seed, openedFirst, payload);
            assert.equal(now.ok, true, now.message);
            assert.deepEqual([now.state, now.result], [before.state, before.result], `seed ${seed}`);
            kinds.add(resultsOf(now.state.domains.director).at(-1).kind);
            state = now.state;
        }
    }
    assert.ok(kinds.size > 5, [...kinds].join());
});

test('the effects are the same too: an agenda moved, a rumour written, someone met', () => {
    const told = story([{ lines: [WORLD[0].lines, '+ agenda Courier — rides in | now: far north | then: reaches the gate | on: March 3, 2026, 06:00 pm'].join('\n') }], makeState());
    const base = withScene(told, { present: ['Elula', 'Bram', 'Orsa'] });
    const state = { ...base, domains: { ...base.domains, cast: { people: { ann: { name: 'Ann', alive: true, met: null, where: 'Elsewhere' } } } } };
    const queries = { 'chronicle.events': () => [{ id: 'ev_1', name: 'Wolf Plague', summary: 'wolves in the fold', state: 'ongoing', place: 'Harrow', factions: [] }], 'atlas.here': () => ({ name: 'Harrow', placeKind: 'town' }) };
    const seen = { moved: 0, calls: new Set() };
    for (let seed = 1; seed <= 150; seed += 1) {
        const [now, before] = [ctx => ctx, openedFirst].map(shape => {
            const calls = [];
            const out = run(state, seed, shape, {}, { queries, call: (type, payload) => { calls.push([type, structuredClone(payload)]); return {}; } });
            assert.equal(out.ok, true, out.message);
            return { state: out.state, result: out.result, calls };
        });
        assert.deepEqual(now, before, `seed ${seed}`);
        if (JSON.stringify(now.state.domains.director.threads) !== JSON.stringify(state.domains.director.threads)) seen.moved += 1;
        for (const [type] of now.calls) seen.calls.add(type);
    }
    assert.ok(seen.moved > 0);
    assert.deepEqual([...seen.calls].sort(), ['cast.meet', 'chronicle.rumor']);
});

test('no question of the roll is asked with the domain open', () => {
    const state = scene(['Elula', 'Bram']);
    for (let seed = 1; seed <= 40; seed += 1) {
        let open = false;
        const result = run(state, seed, ctx => ({ ...ctx, draft: name => { open = true; return ctx.draft(name); }, query: (name, args) => { assert.equal(open, false, name); return ctx.query(name, args); } }));
        assert.equal(result.ok, true, result.message);
    }
});

test('a changed scene or clock changes what is rolled', () => {
    const texts = state => JSON.stringify(Array.from({ length: 40 }, (_, seed) => resultsOf(run(state, seed, ctx => ctx).state.domains.director)));
    assert.notEqual(texts(scene(['Elula', 'Bram'])), texts(scene(['Astra'])));
});

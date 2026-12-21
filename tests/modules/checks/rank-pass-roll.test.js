// The rule mark rankTasks in the `checks.roll` command: a task below the reader's rank passes without a die, but not while a fight is on (a live
// foe on a Foes block of the Data modules' state, as cast/cast/entries-parts/foes.js reads it, that is no leftover), nor a contested check (a `vs:`
// one, NPC State on or off, or a pre-roll's opposed try); the practice is asked as a trivial success, with the mark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, deepFreeze, makeState, run } from './helpers.js';

const ARCHERY = { id: 'sk_archery1', name: 'Archery', description: '', cost: 'free', rank: 2, progress: 0 };
const FOES = { active: { f: { hash: 'h' } }, pins: { h: { definition: { role: 'foes' } } }, instances: { f: { chat: { fields: { foe1: 'Ridge cutpurses', count1: 2, hurt1: 3 } } } } };

// (the world pulse's recorded results, each with the Foes slots it saw, as world/pulse/effects-parts/command.js keeps them)
const pulse = (...seen) => [{ results: seen.map((foes, at) => ({ at: at + 1, kind: 'SKIP', ...(foes ? { foes } : {}) })) }];
const SEEN = '1:Ridge cutpurses:2:3';

function roll({ foes = null, director = null, ...payload } = {}) {
    const practised = [];
    const base = makeState();
    const state = foes ? deepFreeze({ ...base, domains: { ...base.domains, dataModules: foes, ...(director ? { director } : {}) } }) : base;
    const out = run(state, 'checks.roll', { skill: 'Archery', evidence: EVIDENCE, dc: 8, skillsPass: true, rankTasks: true, ...payload }, {
        cause: 'capture', source: { evidence: EVIDENCE }, die: 10, features: { 'skills.enabled': true },
        queries: { 'skills.skill': ARCHERY, 'npc.identity': { id: 'np_00000001', name: 'Mira' } },
        calls: { 'skills.practice': args => { practised.push(args); return { data: { v2: { result: { gained: 1, rank: 2, progress: 1 } } } }; } },
    });
    assert.equal(out.ok, true, out.message);
    return { row: Object.values(out.state.domains.checks.log)[0], summary: out.result.summary, practised, request: out.result.data.v2.result.request };
}

test('an apprentice task by an Adept passes without a die and is practised as a trivial success, with the mark', () => {
    const { row, summary, practised } = roll();
    assert.deepEqual([row.unrolled, row.die, row.band, row.difficulty], ['Adept', 0, 'success', 'apprentice']);
    assert.equal(summary, 'You try Archery. Adept: passes without a roll (apprentice task).');
    assert.deepEqual(practised, [{ skill: 'sk_archery1', check: row.id, band: 'success', dc: 8, skillsPass: true, rankTasks: true, unrolled: true }]);
});

test('while a fight is on the same task rolls; a won fight (the group down) is no fight', () => {
    const fight = roll({ foes: FOES });
    assert.deepEqual([fight.row.unrolled, fight.row.die], [undefined, 10]);
    assert.equal(fight.practised[0].unrolled, undefined);
    const won = structuredClone(FOES);
    won.instances.f.chat.fields.hurt1 = 0;
    assert.equal(roll({ foes: won }).row.unrolled, 'Adept');
});

test('a vs: check rolls; without the mark the task rolls and practises as before', () => {
    assert.equal(roll({ targetNpc: 'np_00000001' }).row.die, 10);
    const old = roll({ rankTasks: undefined });
    assert.deepEqual([old.row.unrolled, old.row.die, old.practised[0].rankTasks], [undefined, 10, undefined]);
});

test('a leftover Foes slot (the same on the last two pulse results) is no fight; one result, or a slot that moved, still is', () => {
    assert.equal(roll({ foes: FOES, director: { pulse: pulse(SEEN, SEEN) } }).row.unrolled, 'Adept');
    assert.equal(roll({ foes: FOES, director: { pulse: pulse(SEEN) } }).row.die, 10);
    assert.equal(roll({ foes: FOES, director: { pulse: pulse('1:Ridge cutpurses:2:4', SEEN) } }).row.die, 10);
    assert.equal(roll({ foes: FOES, director: { pulse: pulse(SEEN, null) } }).row.die, 10);
});

test('contested (a vs: NPC State does not know, or a pre-roll\'s opposed try) rolls, and is no part of the request', () => {
    const contested = roll({ contested: true });
    assert.deepEqual([contested.row.unrolled, contested.row.die], [undefined, 10]);
    assert.equal(contested.request, roll({ rankTasks: undefined }).request, 'the same request as an uncontested try');
    const bad = run(makeState(), 'checks.roll', { skill: 'Archery', evidence: EVIDENCE, contested: 'yes' }, { cause: 'capture', source: { evidence: EVIDENCE } });
    assert.deepEqual([bad.ok, bad.code], [false, 'INVALID']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCondState, row, run } from './condition-helpers.js';

const SKILL = 'sk_00000001';
const CHECK = 'ck_00000001';
const ARMOUR = { 'inventory.armour': { owner: 'party', armour: true, shield: false } };
const SHIELD = { 'inventory.armour': { owner: 'party', armour: false, shield: true } };
const CLOCK = { 'director.replyClock': { minutes: 0 } };

test('a hit lands on the reader, lightened by armour, and a second send of the same line changes nothing', () => {
    const state = makeCondState([]);
    const out = run(state, 'skills.hit', { steps: 2, key: 'rp_1:0:hit:' }, { queries: ARMOUR });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual([out.result.data.v2.result.applied, out.result.data.v2.result.blocked], [1, 1]);
    assert.equal(out.state.domains.skills.condition.wounds, 1);
    const again = run(out.state, 'skills.hit', { steps: 2, key: 'rp_1:0:hit:' }, { queries: ARMOUR });
    assert.equal(again.result.data.v2.result.applied, 0);
    assert.deepEqual(again.state.domains.skills, out.state.domains.skills);
});

test('a shield turns the first hit in a fight; the next hit in the same fight lands', () => {
    const state = makeCondState([]);
    const first = run(state, 'skills.hit', { steps: 2, key: 'rp_1:0:hit:', fight: 'the gate' }, { queries: SHIELD });
    assert.deepEqual([first.result.data.v2.result.applied, first.state.domains.skills.condition.shield], [0, ['the gate']]);
    const second = run(first.state, 'skills.hit', { steps: 2, key: 'rp_1:1:hit:', fight: 'the gate' }, { queries: SHIELD });
    assert.equal(second.result.data.v2.result.applied, 2);
});

test('a hit is story-written, and its steps are 1 to 5', () => {
    const state = makeCondState([]);
    assert.equal(run(state, 'skills.hit', { steps: 2, key: 'rp_1:0:hit:' }, { cause: 'ui' }).code, 'REFUSED');
    assert.equal(run(state, 'skills.hit', { steps: 0, key: 'rp_1:0:hit:' }).code, 'INVALID');
    assert.equal(run(state, 'skills.hit', { steps: 6, key: 'rp_1:0:hit:' }).code, 'INVALID');
    assert.equal(run(state, 'skills.hit', { steps: 1 }).code, 'INVALID');
});

test('a heal takes wound steps off, never below Unhurt, and reports the steps it really took', () => {
    const state = makeCondState([], { wounds: 3, strain: 2, shield: [] });
    const out = run(state, 'skills.heal', { steps: 5, key: 'rp_1:0:heal:' });
    assert.deepEqual([out.state.domains.skills.condition, out.result.data.v2.result.applied], [{ wounds: 0, strain: 2, shield: [] }, 3]);
});

test('a night\'s rest sets the strain to Fresh (absolute); a short rest takes one step off; wounds stay', () => {
    const state = makeCondState([], { wounds: 1, strain: 3, shield: [] });
    const night = run(state, 'skills.rest', { kind: 'night', key: 'rp_1:0:rest:' });
    assert.deepEqual([night.state.domains.skills.condition.strain, night.state.domains.skills.condition.wounds], [0, 1]);
    assert.ok(night.marks.includes('absolute skills/condition/strain'));
    const short = run(state, 'skills.rest', { kind: 'short', key: 'rp_1:0:rest:' });
    assert.equal(short.state.domains.skills.condition.strain, 2);
    assert.equal(run(state, 'skills.rest', { kind: 'weekend', key: 'rp_1:0:rest:' }).code, 'INVALID');
});

test('a check\'s try costs its Strain cost in steps, and at Spent a bad result costs a wound step', () => {
    const rows = [row(SKILL, 'Archery', 'straining')];
    const fresh = run(makeCondState(rows), 'skills.strain', { skill: SKILL, check: CHECK, band: 'success' }, { caller: 'checks' });
    assert.equal(fresh.state.domains.skills.condition.strain, 1);
    const spent = makeCondState(rows, { wounds: 0, strain: 3, shield: [] });
    const bad = run(spent, 'skills.strain', { skill: SKILL, check: CHECK, band: 'failure' }, { caller: 'checks' });
    assert.deepEqual([bad.state.domains.skills.condition.strain, bad.state.domains.skills.condition.wounds], [3, 1]);
    assert.equal(bad.result.data.v2.result.edge, -2);
});

test('a free skill costs no strain, a check is the only caller, and one check counts once', () => {
    const state = makeCondState([row(SKILL, 'Archery', 'free')]);
    const free = run(state, 'skills.strain', { skill: SKILL, check: CHECK, band: 'failure' }, { caller: 'checks' });
    assert.deepEqual(free.state.domains.skills.condition, { wounds: 0, strain: 0, shield: [] });
    assert.equal(run(state, 'skills.strain', { skill: SKILL, check: CHECK, band: 'failure' }, { caller: 'story' }).code, 'REFUSED');
    const straining = makeCondState([row(SKILL, 'Archery', 'straining')]);
    const once = run(straining, 'skills.strain', { skill: SKILL, check: CHECK, band: 'success' }, { caller: 'checks' });
    const twice = run(once.state, 'skills.strain', { skill: SKILL, check: CHECK, band: 'success' }, { caller: 'checks' });
    assert.deepEqual([once.state.domains.skills.condition.strain, twice.state.domains.skills.condition.strain], [1, 1]);
});

test('healing by time is the story clock\'s: one step each time another three days pass; any other caller is refused', () => {
    const state = makeCondState([], { wounds: 2, strain: 0, shield: [] });
    const span = { from: 0, now: 3 * 1440 };
    assert.equal(run(state, 'skills.timeHeal', span, { caller: 'skills' }).code, 'REFUSED');
    assert.equal(run(state, 'skills.timeHeal', { from: 0 }, { caller: 'story-director' }).code, 'INVALID');
    const none = run(state, 'skills.timeHeal', { from: 0, now: 100 }, { caller: 'story-director' });
    assert.equal(none.ok, true, none.message);
    assert.equal(none.state.domains.skills.condition.wounds, 2);
    const once = run(state, 'skills.timeHeal', span, { caller: 'story-director' });
    assert.deepEqual([once.state.domains.skills.condition.wounds, once.result.data.v2.result.applied], [1, 1]);
    assert.equal(run(once.state, 'skills.timeHeal', span, { caller: 'story-director' }).result.data.v2.result.applied, 0);
});

test('two hits in one reply with a shield held and no fight label: the shield turns the first, the second lands', () => {
    const state = makeCondState([]);
    const first = run(state, 'skills.hit', { steps: 2, key: 'rp_1:0:hit:a' }, { queries: SHIELD, reply: { sid: 'rp_1' } });
    const second = run(first.state, 'skills.hit', { steps: 2, key: 'rp_1:1:hit:b' }, { queries: SHIELD, reply: { sid: 'rp_1' } });
    assert.deepEqual([first.result.data.v2.result.applied, second.result.data.v2.result.applied], [0, 2]);
    assert.deepEqual(second.state.domains.skills.condition.shield, ['rp_1']);
});

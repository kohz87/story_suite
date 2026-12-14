import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, makeState, run, write } from './helpers.js';
import { standingOf } from '../../../modules/skills/row.js';

const CHECK = 'ck_00000001';
const CHECKS = { defaultDc: 15 };

/** A state with one skill (Archery at the given rank and progress). */
function withSkill(rank = 0, progress = 0) {
    const made = run(makeState(), 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' });
    const id = made.result.data.v2.result.skill;
    const state = { ...made.state, domains: { ...made.state.domains, skills: { ...made.state.domains.skills, skills: { [id]: { ...made.state.domains.skills.skills[id], points: rank * 100 + progress } } } } };
    return { state, id };
}

test('a check teaches its skill from the checks caller only: weighted by rank, and once per check', () => {
    const { state, id } = withSkill(1, 10);
    const out = run(state, 'skills.practice', { skill: id, check: CHECK, band: 'success', dc: 12 }, { cause: 'capture', caller: 'checks', checks: CHECKS });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(out.result.data.v2.result, { skill: id, gained: 5, rank: 1, progress: 15, rankUp: null });
    assert.equal(standingOf(out.state.domains.skills.skills[id]).progress, 15);
    // (quiet the second time: a refusal here would take the whole check with it)
    const again = run(out.state, 'skills.practice', { skill: id, check: CHECK, band: 'success', dc: 12 }, { cause: 'capture', caller: 'checks', checks: CHECKS });
    assert.deepEqual([again.ok, again.result.data.v2.result.gained, again.state.domains.skills], [true, 0, out.state.domains.skills]);
});

test('practice from another module is refused, and a skill that is not the reader\'s changes nothing', () => {
    const { state, id } = withSkill();
    assert.equal(run(state, 'skills.practice', { skill: id, check: CHECK, band: 'failure', dc: 15 }, { cause: 'capture', caller: 'story' }).code, 'REFUSED');
    const none = run(state, 'skills.practice', { skill: 'sk_00000009', check: CHECK, band: 'failure', dc: 15 }, { cause: 'capture', caller: 'checks', checks: CHECKS });
    assert.equal(none.ok, true);
    assert.equal(none.result.data.v2.result.gained, 0);
    assert.deepEqual(none.state.domains.skills, state.domains.skills);
});

test('practice carries a rank up with the result naming it', () => {
    const { state, id } = withSkill(0, 97);
    const out = run(state, 'skills.practice', { skill: id, check: CHECK, band: 'great', dc: 16 }, { cause: 'capture', caller: 'checks', checks: CHECKS });
    assert.deepEqual([standingOf(out.state.domains.skills.skills[id]).rank, standingOf(out.state.domains.skills.skills[id]).progress, out.result.data.v2.result.rankUp], [1, 7, 'Apprentice']);
});

test('training counts sessions up to the days the clock moved in this reply, once per skill per reply', () => {
    const { state, id } = withSkill(0, 0);
    const queries = { 'director.replyClock': { minutes: 0 } };
    const reply = { sid: 'rp_00000001' };
    const out = run(state, 'skills.train', { skill: id, sessions: 5 }, { cause: 'story', caller: 'skills', reply, time: 3 * 1440 + 100, queries });
    assert.equal(out.ok, true, out.message);
    assert.equal(out.result.data.v2.result.gained, 3);
    assert.equal(run(out.state, 'skills.train', { skill: id, sessions: 1 }, { cause: 'story', caller: 'skills', reply, time: 3 * 1440, queries }).code, 'LIMITED');
    const noClock = run(state, 'skills.train', { skill: id, sessions: 9 }, { cause: 'story', caller: 'skills', reply, time: null, queries: {} });
    assert.equal(noClock.result.data.v2.result.gained, 1);
    assert.equal(run(state, 'skills.train', { skill: id, sessions: 1 }, { cause: 'ui', reply }).code, 'REFUSED');
    const long = run(state, 'skills.train', { skill: id, sessions: 90 }, { cause: 'story', caller: 'skills', reply, time: 120 * 1440, queries });
    assert.equal(long.ok, true, long.message);
    assert.equal(long.result.data.v2.result.gained, 60, 'a long skip: 90 sessions count as 60, not refused');
});

test('a lesson is 5 times the threat factor of the foe kind against the rank; a threat that teaches nothing is refused', () => {
    const { state, id } = withSkill(0, 0);
    const reply = { sid: 'rp_00000001' };
    const out = run(state, 'skills.lesson', { skill: id, from: 'trained' }, { cause: 'story', caller: 'skills', reply, checks: CHECKS });
    assert.equal(out.ok, true, out.message);
    assert.equal(out.result.data.v2.result.gained, 10);
    assert.equal(run(state, 'skills.lesson', { skill: id, from: 'dragon' }, { cause: 'story', caller: 'skills', reply }).code, 'INVALID');
    const far = withSkill(6, 0);
    const none = run(far.state, 'skills.lesson', { skill: far.id, from: 'vermin' }, { cause: 'story', caller: 'skills', reply, checks: CHECKS });
    assert.equal(none.code, 'REFUSED');
});

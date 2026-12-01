import test from 'node:test';
import assert from 'node:assert/strict';
import { effective, initialChecks, policyOf, projection } from '../../../modules/checks/state.js';

test('the empty state is an empty policy, writes and log; missing parts read as empty', () => {
    assert.deepEqual(initialChecks(), { policy: { actors: {}, defaultActor: null }, writes: {}, log: {} });
    assert.deepEqual(policyOf(null), { actors: {}, defaultActor: null });
    assert.deepEqual(policyOf({ policy: { actors: [], defaultActor: 4 } }), { actors: {}, defaultActor: null });
});

test('the projection holds actors and the social switch, sorted, with a 64-hex hash; the writes and log are left out', () => {
    const checks = { policy: { actors: { ca_bbbbbbbb: { id: 'ca_bbbbbbbb', name: 'Sai', bonuses: { STR: 1, 'topic:lore': 2 } }, ca_aaaaaaaa: { id: 'ca_aaaaaaaa', name: 'Rav', bonuses: {} } }, defaultActor: 'ca_aaaaaaaa' }, writes: { wr_1: {} }, log: { ck_1: {} } };
    const view = projection(checks, {});
    assert.deepEqual(Object.keys(view.actors), ['ca_aaaaaaaa', 'ca_bbbbbbbb']);
    assert.deepEqual(Object.keys(view.actors.ca_bbbbbbbb.bonuses), ['STR', 'topic:lore']);
    assert.equal(view.defaultActor, 'ca_aaaaaaaa');
    assert.equal(view.social, true);
    assert.match(view.hash, /^[0-9a-f]{64}$/);
    assert.equal('writes' in view, false);
    assert.equal('log' in view, false);
});

test('the hash moves with the policy and with the social switch, and not with the check numbers', () => {
    const base = initialChecks();
    const hash = projection(base, {}).hash;
    assert.notEqual(projection(base, { social: false }).hash, hash);
    assert.equal(effective({ social: false }).social, false);
    assert.equal(effective({}).social, true);
    assert.equal(projection(base, { defaultDc: 18, dcEasy: 9 }).hash, hash, 'a check number is not part of the policy');
    const named = { policy: { actors: { ca_aaaaaaaa: { id: 'ca_aaaaaaaa', name: 'Rav', bonuses: {} } }, defaultActor: null }, writes: {}, log: {} };
    assert.notEqual(projection(named, {}).hash, hash);
});

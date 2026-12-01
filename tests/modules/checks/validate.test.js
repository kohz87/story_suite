import test from 'node:test';
import assert from 'node:assert/strict';
import { bonusKeyOk, validateChecks } from '../../../modules/checks/validate.js';
import { initialChecks } from '../../../modules/checks/state.js';
import { TOPIC_NAMES } from '../../../modules/checks/topics.js';
import { resultRow } from '../../../modules/checks/record.js';

const actor = { id: 'ca_aaaaaaaa', name: 'Rav', bonuses: { CHA: 2, 'topic:social': -1 } };
const withActor = { ...initialChecks(), policy: { actors: { ca_aaaaaaaa: actor }, defaultActor: 'ca_aaaaaaaa' } };
const row = resultRow({ id: 'ck_aaaaaaaa', evidence: 'rp_00000001', seq: 1, who: 'Rav', skill: 'Archery', stat: 'DEX', dc: 15, die: 12, parts: [], mod: 0, total: 12, band: 'failure' });

test('the empty state and a real actor and result row are valid', () => {
    assert.deepEqual(validateChecks(initialChecks(), TOPIC_NAMES), []);
    assert.deepEqual(validateChecks({ ...withActor, log: { ck_aaaaaaaa: row } }, TOPIC_NAMES), []);
});

test('a bonus key is a stat or a known topic; LUK is not a stat here', () => {
    assert.equal(bonusKeyOk('WIS', TOPIC_NAMES), true);
    assert.equal(bonusKeyOk('topic:lore', TOPIC_NAMES), true);
    assert.equal(bonusKeyOk('topic:cooking', TOPIC_NAMES), false);
    assert.equal(bonusKeyOk('LUK', TOPIC_NAMES), false);
});

test('a bad actor, a bad bonus, a bad band and an unknown field are reported', () => {
    const bad = { ...withActor, policy: { actors: { ca_aaaaaaaa: { ...actor, bonuses: { LUK: 1 } } }, defaultActor: 'ca_bbbbbbbb' } };
    const problems = validateChecks(bad, TOPIC_NAMES).join(' ');
    assert.match(problems, /bonuses\.LUK/);
    assert.match(problems, /defaultActor is null or an actor/);
    assert.match(validateChecks({ ...initialChecks(), log: { ck_aaaaaaaa: { ...row, band: 'maybe' } } }, TOPIC_NAMES).join(' '), /needs whole dice and a band/);
    assert.match(validateChecks({ ...initialChecks(), extra: 1 }, TOPIC_NAMES).join(' '), /unknown field "extra"/);
    assert.deepEqual(validateChecks(null, TOPIC_NAMES), ['checks is not { policy, writes, log }.']);
});

// `~ practice` (owner, 2 Dec): practice from use without a roll, weighed by rank, once per skill per reply, not after a check of the reply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPracticeLine } from '../../../modules/skills/practice-line.js';
import { useSkill, usedKey } from '../../../modules/skills/use-command.js';
import { numbersOf } from '../../../modules/checks/numbers-read.js';

function ctxFor({ points = 0, claimed = [] } = {}) {
  const skills = { name: '', skills: { sk_aaaaaaaa: { id: 'sk_aaaaaaaa', name: 'Windsense', points, cost: 'free', desc: '' } } };
  const claims = new Set(claimed);
  const ctx = {
    cause: 'story', reply: { sid: 'sw_1' }, settings: () => null,
    read: () => skills, draft: () => skills, claim: key => (claims.has(key) ? false : (claims.add(key), true)), ifThere: () => {},
    fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
    call: (name, payload) => useSkill(ctx, payload),
  };
  return { ctx, skills, claims };
}

test('gain 1, 2 and 3 give the Check numbers\' use, lesson and breakthrough points at Novice', () => {
  const numbers = numbersOf(null);
  assert.deepEqual(numbers.practice.use, [5, 10, 20]);
  for (const [gain, want] of [[1, 5], [2, 10], [3, 20]]) {
    const { ctx } = ctxFor();
    const out = applyPracticeLine(ctx, { kind: 'practice', name: 'windsense', labels: { gain: String(gain) } });
    assert.equal(out.data.v2.result.gained, want);
  }
});

test('once per skill per reply, and not after a check of the same reply practised it', () => {
  const { ctx } = ctxFor();
  applyPracticeLine(ctx, { kind: 'practice', name: 'Windsense', labels: {} });
  assert.throws(() => applyPracticeLine(ctx, { kind: 'practice', name: 'Windsense', labels: {} }), /already grew/);
  const after = ctxFor({ claimed: [usedKey('sw_1', 'sk_aaaaaaaa')] });
  assert.throws(() => applyPracticeLine(after.ctx, { kind: 'practice', name: 'Windsense', labels: {} }), /already grew/);
});

test('an unknown skill or a bad gain is refused; the reader cannot write it from a button', () => {
  const { ctx } = ctxFor();
  assert.throws(() => applyPracticeLine(ctx, { kind: 'practice', name: 'Flying', labels: {} }), /no skill called Flying/);
  assert.throws(() => applyPracticeLine(ctx, { kind: 'practice', name: 'Windsense', labels: { gain: '4' } }), /gain is 1, 2 or 3/);
  ctx.cause = 'ui';
  assert.throws(() => useSkill(ctx, { skill: 'sk_aaaaaaaa', gain: 1 }), /written by the story/);
});

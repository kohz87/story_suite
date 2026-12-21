// The Rolls section's view-model (ui/select/rolls.js): the band words and tones, the working line, the parts, and what is dropped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollsOf, ROLLS_QUERY } from '../../../ui/select/rolls.js';
import { rollsSection } from '../../../ui/chat/fold-rolls.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

const ROW = {
  who: 'Rav',
  skill: 'Persuade',
  difficulty: 10,
  die: 12,
  parts: [{ label: 'Novice', amount: 0 }, { label: 'Charm', amount: 2 }],
  total: 14,
  band: 'success',
};

test('the query the rolls come from is named once', () => {
  assert.equal(ROLLS_QUERY, 'reply.rolls');
});

test('a success is green and reads "success"; the chip line is what it was for, its total, and the word', () => {
  const [roll] = rollsOf([ROW]);
  assert.equal(roll.tone, 'good');
  assert.equal(roll.word, 'success');
  assert.equal(roll.line, 'Persuade 14 · success');
  assert.equal(roll.who, 'Rav');
  assert.equal(roll.what, 'Persuade');
  assert.equal(roll.difficulty, '10');
  assert.equal(roll.die, 12);
  assert.deepEqual(roll.parts, [{ label: 'Novice', amount: 0 }, { label: 'Charm', amount: 2 }]);
});

test('the open line: the difficulty, then the die and each part with its sign; a note is kept', () => {
  const [roll] = rollsOf([{ ...ROW, note: 'practice +5' }]);
  assert.equal(roll.against, 'vs 10');
  assert.equal(roll.sum, 'd20 12 + 0 Novice + 2 Charm =');
  assert.equal(roll.note, 'practice +5');
});

test('the bands: great and success green, at a cost amber, failure red', () => {
  const rows = ['great', 'success', 'cost', 'failure'].map(band => ({ ...ROW, band }));
  const got = rollsOf(rows).map(roll => [roll.band, roll.tone, roll.word]);
  assert.deepEqual(got, [['great', 'good', 'great'], ['success', 'good', 'success'], ['cost', 'warn', 'at a cost'], ['failure', 'bad', 'failure']]);
});

test('a plain check with no skill is called "Check"; a negative part reads with a minus sign', () => {
  const [roll] = rollsOf([{ ...ROW, skill: '', parts: [{ label: 'Tired', amount: -1 }], total: 9, band: 'failure' }]);
  assert.equal(roll.what, 'Check');
  assert.equal(roll.line, 'Check 9 · failure');
  assert.equal(roll.sum, 'd20 12 − 1 Tired =');
});

test('a roll with no die or no difficulty still reads; a text difficulty is kept as words', () => {
  const [roll] = rollsOf([{ who: 'Bernd', band: 'cost', total: 7, difficulty: 'hard', die: null, parts: [] }]);
  assert.equal(roll.die, null);
  assert.equal(roll.difficulty, 'hard');
  assert.equal(roll.sum, '=');
  assert.equal(roll.against, 'hard');
});

test('rows without who, a known band or a total are dropped; non-list input gives none', () => {
  const rows = rollsOf([{ ...ROW, who: '' }, { ...ROW, band: 'lucky' }, { ...ROW, total: 'x' }, null, ROW]);
  assert.equal(rows.length, 1);
  assert.deepEqual(rollsOf(null), []);
  assert.deepEqual(rollsOf({ rows: [ROW] }), []);
});

test('a part with no label or a non-number amount is dropped; at most eight parts and twelve rolls are kept', () => {
  const parts = [{ label: '', amount: 1 }, { label: 'Bad', amount: 'x' }, ...Array.from({ length: 10 }, (_, at) => ({ label: `P${at}`, amount: 1 }))];
  const [roll] = rollsOf([{ ...ROW, parts }]);
  assert.equal(roll.parts.length, 8);
  assert.equal(roll.parts[0].label, 'P0');
  assert.equal(rollsOf(Array.from({ length: 20 }, () => ROW)).length, 12);
});

test('text is plain and trimmed; a long skill name is cut, not parsed', () => {
  const [roll] = rollsOf([{ ...ROW, who: '  <b>Rav</b>\n  ', skill: 'x'.repeat(60) }]);
  assert.equal(roll.who, '<b>Rav</b>');
  assert.equal(roll.what.length, 40);
});

test('a task below the roller\'s rank passed without a roll: no die, the rank before the difficulty, "no roll" on its chip (rule mark rankTasks)', () => {
  installFakeDom();
  const [roll] = rollsOf([{ who: 'You', skill: 'Archery', difficulty: 'apprentice (8)', die: 0, parts: [], total: 0, band: 'success', unrolled: true, rank: 'Adept', note: 'Archery +1 (1/100)' }]);
  assert.deepEqual([roll.die, roll.line, roll.against, roll.sum, roll.unrolled, roll.word], [null, 'Archery · no roll · success', 'Adept · apprentice (8)', 'passes without a roll', true, 'success']);
  const open = rollsSection({ rolls: [roll], open: true });
  assert.match(open.textContent, /Adept · apprentice \(8\)passes without a roll → success/u);
  assert.doesNotMatch(open.textContent, /d20|→ 0|\b0 →/u);
  assert.equal(rollsOf([{ ...ROW, unrolled: false }])[0].unrolled, false, 'a rolled check is as before');
});

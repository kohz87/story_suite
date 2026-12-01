// reply.rolls: one reply's checks read from its own receipts, the same after the record is saved and read again, and gone with its receipt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { replyRolls } from '../../../../modules/scene/domains/core/reply-rolls.js';
import { rollsOf } from '../../../../ui/select/rolls.js';

const story = (index, rows, id = `s${index}`) => ({ index, receipt: { id, type: 'rpg.check', data: { v2: { checks: { v: 1, results: rows } } } } });
const command = (index, result) => ({ index, receipt: { data: { v2: { result } } } });
const toolsOf = entries => ({ receipts: () => entries });
const KEPT = { who: 'Rav', what: 'Archery', stat: 'dex', rank: 3, rankName: 'Expert', difficulty: 'hard', dc: 14, die: 13, bonus: 3, total: 16, outcome: 'success', decisive: false, practice: { skill: 'Archery', n: 1 }, practiceGained: 3 };
const STATE = { domains: { checks: { log: { c1: { skill: 'Persuade' } }, policy: { actors: { a1: { name: 'Rav' } } } } } };
const RESULT = { check: 'c1', actor: 'a1', die: 12, modifiers: [{ reason: 'social', amount: 1 }], total: 13, dc: 10, outcome: 'success' };

test('a story check and a ? check of one reply come back as rows the Rolls section reads, in order; other replies\' are not there', () => {
  const entries = [story(2, [KEPT]), command(2, RESULT), story(4, [{ ...KEPT, outcome: 'fail' }])];
  const rows = replyRolls(STATE, { index: 2 }, toolsOf(entries));
  assert.deepEqual(rows.map(row => [row.who, row.skill, row.total, row.band]), [['Rav', 'Archery', 16, 'success'], ['Rav', 'Persuade', 13, 'success']]);
  assert.deepEqual(rollsOf(rows).map(roll => roll.line), ['Archery 16 · success', 'Persuade 13 · success']);
  assert.equal(replyRolls(STATE, { index: 4 }, toolsOf(entries))[0].band, 'failure');
  assert.deepEqual(replyRolls(STATE, { index: 3 }, toolsOf(entries)), []);
});

test('replay equals live: a saved and reloaded record gives the same rows, a repeated result once, and a removed receipt takes its rows', () => {
  const entries = [story(1, [{ ...KEPT, decisive: true }]), command(1, RESULT), command(1, RESULT)];
  const live = replyRolls(STATE, { index: 1 }, toolsOf(entries));
  const reloaded = replyRolls(JSON.parse(JSON.stringify(STATE)), { index: 1 }, toolsOf(JSON.parse(JSON.stringify(entries))));
  assert.deepEqual(reloaded, live);
  assert.equal(live.length, 2);
  assert.equal(live[0].band, 'great');
  assert.equal(replyRolls(STATE, { index: 1 }, toolsOf(entries.slice(1))).length, 1, 'a swipe or delete that drops the receipt drops its roll');
});

test('no receipts, a failing read or a broken record give no rows', () => {
  assert.deepEqual(replyRolls({}, { index: 1 }, {}), []);
  assert.deepEqual(replyRolls({}, { index: 1 }, { receipts: () => { throw new Error('gone'); } }), []);
  assert.deepEqual(replyRolls({}, { index: 1 }, toolsOf([{ index: 1, receipt: null }, story(1, 'x'), command(1, { check: 'c1' })])), []);
});

test('only the reply\'s latest check step counts, as the Check card reads it, and one replay skipped shows no roll', () => {
  const entries = [story(2, [{ ...KEPT, total: 9 }], 'first'), story(2, [KEPT], 'second')];
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf(entries)).map(row => row.total), [16]);
  const skipped = receipts => () => [{ index: 2, receipts }];
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf(entries.slice(1)), skipped(['second'])), []);
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf(entries), skipped(['second'])).map(row => row.total), [9]);
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf([{ index: 2, receipt: { ...command(2, RESULT).receipt, id: 'q' } }]), skipped(['q'])), [], 'a skipped ? check too');
  assert.equal(replyRolls(STATE, { index: 2 }, toolsOf(entries), () => [{ index: 4, receipts: ['second'] }]).length, 1, 'another reply\'s problem is not this one\'s');
  const other = story(2, [KEPT]);
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf([{ index: 2, receipt: { ...other.receipt, type: 'other' } }])), []);
});

test('the working names the rank; a plain stat roll names none', () => {
  const [roll] = rollsOf(replyRolls(STATE, { index: 2 }, toolsOf([story(2, [KEPT])])));
  assert.equal(roll.against, 'Expert · hard (14)');
  const [plain] = rollsOf(replyRolls(STATE, { index: 2 }, toolsOf([story(2, [{ ...KEPT, what: 'DEX', rank: 0, rankName: 'Rank 0' }])])));
  assert.equal(plain.against, 'hard (14)');
});

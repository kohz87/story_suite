// reply.rolls: one reply's checks read from its own receipts, the same after the record is saved and read again, and gone with its receipt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { replyRolls } from '../../../../modules/scene/domains/core/reply-rolls.js';
import { rollsOf } from '../../../../ui/select/rolls.js';

const command = (index, result, id) => ({ index, receipt: { id, data: { v2: { result } } } });
const toolsOf = entries => ({ receipts: () => entries });
const STATE = { domains: { checks: { log: { c1: { who: 'Rav', skill: 'Persuade', difficulty: 'hard' }, c2: { skill: 'Archery' } }, policy: { actors: { a1: { name: 'Mara' } } } } } };
const RESULT = { check: 'c1', actor: 'a1', die: 12, modifiers: [{ reason: 'Rank', amount: 1 }], total: 13, dc: 14, band: 'at a cost' };
const OTHER = { check: 'c2', actor: 'a1', die: 20, modifiers: [], total: 20, dc: 15, band: 'great' };

test('the checks of one reply come back as rows the Rolls section reads, in order; other replies\' are not there', () => {
  const entries = [command(2, RESULT), command(2, OTHER), command(4, { ...RESULT, check: 'c3' })];
  const rows = replyRolls(STATE, { index: 2 }, toolsOf(entries));
  assert.deepEqual(rows.map(row => [row.who, row.skill, row.total, row.band, row.difficulty]), [['Rav', 'Persuade', 13, 'cost', 'hard (14)'], ['Mara', 'Archery', 20, 'great', '15']]);
  assert.deepEqual(rollsOf(rows).map(roll => roll.line), ['Persuade 13 · at a cost', 'Archery 20 · great']);
  assert.deepEqual(replyRolls(STATE, { index: 3 }, toolsOf(entries)), []);
});

test('replay equals live: a saved and reloaded record gives the same rows, a repeated result once, and a removed receipt takes its rows', () => {
  const entries = [command(1, RESULT), command(1, RESULT), command(1, OTHER)];
  const live = replyRolls(STATE, { index: 1 }, toolsOf(entries));
  const reloaded = replyRolls(JSON.parse(JSON.stringify(STATE)), { index: 1 }, toolsOf(JSON.parse(JSON.stringify(entries))));
  assert.deepEqual(reloaded, live);
  assert.equal(live.length, 2);
  assert.equal(replyRolls(STATE, { index: 1 }, toolsOf(entries.slice(2))).length, 1, 'a swipe or delete that drops the receipt drops its roll');
});

test('no receipts, a failing read or a broken record give no rows', () => {
  assert.deepEqual(replyRolls({}, { index: 1 }, {}), []);
  assert.deepEqual(replyRolls({}, { index: 1 }, { receipts: () => { throw new Error('gone'); } }), []);
  assert.deepEqual(replyRolls({}, { index: 1 }, toolsOf([{ index: 1, receipt: null }, command(1, { check: 'c1' })])), []);
});

test('a check replay skipped shows no roll, and another reply\'s problem is not this one\'s', () => {
  const entries = [command(2, RESULT, 'q')];
  const skipped = receipts => () => [{ index: 2, receipts }];
  assert.deepEqual(replyRolls(STATE, { index: 2 }, toolsOf(entries), skipped(['q'])), []);
  assert.equal(replyRolls(STATE, { index: 2 }, toolsOf(entries), () => [{ index: 4, receipts: ['q'] }]).length, 1);
});

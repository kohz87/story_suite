import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replyRolls } from '../../../modules/scene/domains/core/reply-rolls.js';

test('a check rolled before the reply (the pre-roll) shows in that reply\'s Rolls, read from the roll history', () => {
  const state = { domains: { checks: { log: { ck_1: { id: 'ck_1', who: 'You', skill: 'Windsense', difficulty: null, dc: 15, die: 1, parts: [], total: 1, band: 'failure' } } } } };
  const tools = { receipts: () => [{ index: 4, receipt: { id: 'rc_1', type: 'assist.precheck', data: { key: 'k', skill: 'Windsense', check: 'ck_1', rolled: true, band: 'failure' } } }] };
  const rows = replyRolls(state, { index: 4 }, tools, () => []);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].who, rows[0].skill, rows[0].die, rows[0].total, rows[0].band, rows[0].difficulty], ['You', 'Windsense', 1, 1, 'failure', '15']);
});

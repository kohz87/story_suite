// A renamed copy named back (H20): a table rename onto another item's name points the stack at that item again. The Bag text's typical edit
// through the real pipeline, with its replay, is bag-v4-flow.test.js (H22).
import test from 'node:test';
import assert from 'node:assert/strict';
import { editTableRow } from '../../../modules/inventory/bag-table-row-edit.js';
import { plainCtx, inventoryOf, def, stack } from './bag-edit.helpers.js';

test('a renamed copy of an item someone else holds can be named back: the stack points at the item again', () => {
  const inv = inventoryOf({ defs: [def('story/rope', 'Rope')], stacks: [stack('s-mine', 'story/rope', 2), stack('s-theirs', 'story/rope', 1, { owner: 'npc_kai' })] });
  editTableRow(plainCtx(), inv, 's-mine', { name: 'Hemp rope' });
  assert.notEqual(inv.stacks['s-mine'].def, 'story/rope', 'a copy of its own');
  assert.equal(inv.defs['story/rope'].name, 'Rope', 'their rope keeps its name');
  editTableRow(plainCtx(), inv, 's-mine', { name: 'Rope' });
  assert.equal(inv.stacks['s-mine'].def, 'story/rope');
});

// The live bar gets the raw tools-handle answer and shows the right figures (the selector converts it first).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSelectors } from '../../../ui/select/build.js';

const sdk = { settings: key => (key ? { injectBudgetTokens: 4000 } : { tailBudget: 1500, contextShare: 40, maxChangeLines: 150 }) };
const tools = { sent: () => ({ size: { tail: 1250, static: 100, total: 8940, own: [] }, budget: 1500, room: 24000, dossier: 3400, text: '' }), problems: () => [], replies: () => [{ index: 2 }], savePoints: () => [] };
const read = () => null;

test('budgetBar shows notes, context share and people from the raw sent() shape', () => {
  const model = buildSelectors(() => null, sdk, tools, null).budgetBar(read);
  const items = Object.fromEntries((model.items ?? []).map(i => [i.key, i.text]));
  assert.equal(items.tailBudget, '1.3k / 1.5k');
  assert.equal(items.contextShare, '37%');
  assert.equal(items.peopleBlockBudget, '3.4k / 4k');
});

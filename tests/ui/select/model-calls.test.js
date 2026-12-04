// Diagnostics › Model calls (owner, 3 Dec): the call log and its rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logCall, callLog } from '../../../core/diagnostics-parts/call-log.js';
import { selectModelCalls, callLabel } from '../../../ui/select/model-calls.js';
import { createModelCalls } from '../../../core/model-call-parts/calls.js';

test('every model call is kept with what it asked and what came back; problems filter; clear', async () => {
  callLog({ clear: true });
  const calls = createModelCalls({ call: async prompt => (prompt.includes('empty') ? '' : 'answer'), log: () => {} });
  await calls.callModel({ prompt: 'Sort this.', module: 'story-block (pre-roll)', maxTokens: 60 });
  await calls.callModel({ prompt: 'empty please', module: 'cast', maxTokens: 700 });
  logCall({ who: 'NPC State (scan)', ms: 1500, outcome: 'timeout', message: 'too slow', prompt: 'x' });
  const kept = callLog();
  assert.equal(kept.length, 3);
  assert.deepEqual(kept.map(row => row.outcome), ['timeout', 'empty', 'ok']);
  assert.equal(kept[2].maxTokens, 2048, 'the budget the call really went out with');
  assert.equal(kept[2].answer, 'answer');
  const vm = selectModelCalls(kept);
  assert.deepEqual(vm.rows.map(row => row.label), ['NPC State (scan)', 'Off-screen cast', 'Pre-roll check']);
  assert.deepEqual([vm.total, vm.problems], [3, 2]);
  assert.equal(selectModelCalls(kept, { problemsOnly: true }).rows.length, 2);
  assert.equal(callLabel({ who: 'models-test' }), 'Models page Test');
  callLog({ clear: true });
  assert.deepEqual(callLog(), []);
});

test('the log keeps the last 100', () => {
  callLog({ clear: true });
  for (let i = 0; i < 130; i += 1) logCall({ who: `c${i}`, prompt: 'p' });
  const kept = callLog();
  assert.equal(kept.length, 100);
  assert.equal(kept[0].who, 'c129');
  callLog({ clear: true });
});

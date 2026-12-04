import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAssistPart } from '../../../modules/assist/index.js';
import { hookTimeout, HOOK_TIMEOUT_MS } from '../../../core/turn.js';

test('the pre-roll hook declares the model call\'s limit, not the core 2.5 s', () => {
  const part = createAssistPart({ settings: () => ({}), timeoutMs: 20000 });
  const limit = hookTimeout(part.hooks.beforeGenerate);
  assert.ok(limit > HOOK_TIMEOUT_MS, 'longer than the core limit');
  assert.equal(limit, 20500);
});

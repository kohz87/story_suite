// Diagnostics: the made-up secrets' counts line (numbers alone), only while the switch is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDiagnostics } from '../../../ui/select/diagnostics.js';

test('made-up secrets: one line of counts while the switch is on, nothing while it is off', () => {
  assert.deepEqual(selectDiagnostics({ director: { notebook: null } }).director, []);
  assert.deepEqual(selectDiagnostics({ director: { notebook: { made: 2, told: 1, calls: 3, stored: 2, failed: 1 } } }).director, ['Made-up secrets: on. 2 kept, 1 told. Calls 3, kept 2, failed 1.']);
  assert.deepEqual(selectDiagnostics({ director: { notebook: {} } }).director, ['Made-up secrets: on. 0 kept, 0 told. Calls 0, kept 0, failed 0.']);
});

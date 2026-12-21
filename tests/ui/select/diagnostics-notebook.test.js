// Diagnostics: the made-up secrets' counts line (numbers alone), only while the switch is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDiagnostics } from '../../../ui/select/diagnostics.js';

test('made-up secrets: one line of counts while the switch is on, nothing while it is off', () => {
  assert.deepEqual(selectDiagnostics({ director: { notebook: null } }).director, []);
  assert.deepEqual(selectDiagnostics({ director: { notebook: { made: 2, told: 1, calls: 3, stored: 2, failed: 1 } } }).director, ['Made-up secrets: on. 2 written, 1 told. This session: 3 calls, 2 saved, 1 failed.']);
  assert.deepEqual(selectDiagnostics({ director: { notebook: {} } }).director, ['Made-up secrets: on. 0 written, 0 told. This session: 0 calls, 0 saved, 0 failed.']);
});

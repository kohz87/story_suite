import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReplicaUrl, checkOutFolder } from '../../scripts/ui-mock/safety.mjs';

test('checkReplicaUrl: accepts a local replica on 8001 or 8002', () => {
  assert.deepEqual(checkReplicaUrl('http://127.0.0.1:8001'), { ok: true, origin: 'http://127.0.0.1:8001' });
  assert.equal(checkReplicaUrl('http://localhost:8002/some/path').ok, true);
});

test('checkReplicaUrl: refuses port 8000, other ports, remote hosts, https and junk', () => {
  assert.match(checkReplicaUrl('http://127.0.0.1:8000').error, /8000 is the owner's/);
  assert.match(checkReplicaUrl('http://127.0.0.1:8003').error, /not a replica port/);
  assert.match(checkReplicaUrl('http://127.0.0.1').error, /not a replica port/);
  assert.match(checkReplicaUrl('http://example.com:8001').error, /on this machine/);
  assert.match(checkReplicaUrl('https://127.0.0.1:8001').error, /must be http/);
  assert.match(checkReplicaUrl('not a url').error, /not a URL/);
});

test('checkOutFolder: refuses the live folder and anything inside it, but not a sibling with the same start', () => {
  const live = ['/tmp/live-suite'];
  assert.equal(checkOutFolder('/tmp/live-suite', live).ok, false);
  assert.equal(checkOutFolder('/tmp/live-suite/shots', live).ok, false);
  assert.equal(checkOutFolder('/tmp/live-suite-shots', live).ok, true);
  assert.equal(checkOutFolder('/tmp/elsewhere/shots', live).path, '/tmp/elsewhere/shots');
});

test('checkOutFolder: the default live roots refuse the owner\'s live SillyTavern folder', () => {
  assert.equal(checkOutFolder('/home/raven/live_sillytavern_repo/story_suite/shots').ok, false);
});

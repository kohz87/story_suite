// The port maps Quiet scene and End this arc to what the engine registers, and the arc planner's names to the page planner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createHost } from '../../../testkit/index.js';

const portOf = host => createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) });
async function world(t) {
  const host = await createHost();
  await host.send('Begin.', 'Opening.');
  t.after(() => host.close());
  return { host, port: portOf(host) };
}

test('Quiet scene and End this arc reach the Director under their registered names', async t => {
  const { host } = await world(t);
  const seen = [];
  const sdk = { ...host.sdk, command: async (type, payload) => { seen.push([type, payload]); return { ok: true }; } };
  const port = createSbPort({ sdk, selectors: {} });
  await port.command('pulse.quiet', { on: true });
  await port.command('arc.end', {});
  assert.deepEqual(seen, [['director.pulse.quiet', { on: true }], ['director.arc.end', {}]]);
});

test('can: the port answers its own names and every registered command, and nothing else', async t => {
  const { port } = await world(t);
  for (const name of ['pulse.quiet', 'arc.end', 'settings.set', 'tracker.pin', 'interaction.stage', 'dm.set']) assert.equal(port.can(name), true, name);
  for (const name of ['npc.merge', 'party.invite', 'scene.correct', '', undefined]) assert.equal(port.can(name), false, String(name));
});

test('Plan the next arc, Accept and Discard go to the page planner; a refused plan comes back as a failure with its words', async () => {
  const { aliasCommand, ALIAS_NAMES } = await import('../../../ui/port/aliases.js');
  const calls = [];
  const arc = () => ({
    plan: async options => { calls.push(['plan', options]); return options.note === 'bad' ? { ok: false, message: 'Planning failed: no answer' } : { ok: true, draft: {} }; },
    accept: async () => { calls.push(['accept']); return { ok: true, receipt: {} }; },
    discard: () => { calls.push(['discard']); return { ok: true }; },
  });
  for (const name of ['arc.plan', 'arc.accept', 'arc.discard']) assert.ok(ALIAS_NAMES.includes(name), name);
  assert.deepEqual(await aliasCommand(null, 'arc.plan', { note: 'more Joris' }, arc), { ok: true });
  assert.deepEqual(await aliasCommand(null, 'arc.accept', {}, arc), { ok: true });
  assert.deepEqual(await aliasCommand(null, 'arc.discard', {}, arc), { ok: true });
  assert.deepEqual(await aliasCommand(null, 'arc.plan', { note: 'bad' }, arc), { ok: false, code: 'FAILED', message: 'Planning failed: no answer' });
  assert.deepEqual(calls[0], ['plan', { reason: 'manual', note: 'more Joris' }]);
});

// A mount the reader adds again after the story took it away: the state stays whole through a delete, and replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { validateInventory } from '../../../modules/inventory/index.js';
import { validateScene } from '../../../modules/scene/index.js';
import { checkInvariants } from '../../suite/qa/helpers/oracle.js';

const ACTORS = { id: 'zz-party', version: '0.0.0', queries: { 'party.actors': () => [{ id: 'ac_mara0001', name: 'Mara' }, { id: 'ac_wessel01', name: 'Wessel' }] } };
const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const last = host => host.ctx.chat.length - 1;
const ok = async (host, name, payload) => { const out = await host.sdk.command(name, payload); assert.equal(out.ok, true, `${name}: ${out.message}`); return out; };
const snapshot = host => JSON.stringify([host.head().domains.inventory, host.head().domains.scene.mounts ?? null]);

async function fresh(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [ACTORS], settings: { features: { 'story-block.rpg': true } } });
  t.after(() => host.close());
  await host.send('Hello.', reply('The road.', ['~ place Stray Oar | kind: inn', '+ item Rope']));
  return host;
}
function steady(host, label) {
  assert.deepEqual(validateInventory(host.head().domains.inventory), [], label);
  assert.deepEqual(validateScene(host.head().domains.scene), [], label);
  checkInvariants(host, label);
  const live = snapshot(host);
  host.store.rebuild();
  assert.equal(snapshot(host), live, `${label}: a rebuild equals live`);
}

test('a mount the story took away and the reader added again: deleting the story\'s removal leaves one row, valid', async t => {
  const host = await fresh(t);
  await host.send('Yard.', reply('The yard.', ['+ mount Burr | kind: mule']));
  await host.send('Sold.', reply('Sold.', ['- mount Burr']));
  const sold = last(host);
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await ok(host, 'mounts.add', { name: 'Burr', kind: 'horse' });
  await host.st.deleteMessage(sold);
  const rows = host.sdk.query('mounts.list');
  assert.deepEqual(rows.map(row => [row.name, row.kind]), [['Burr', 'horse']], 'one Burr: the reader\'s add stands on the old key');
  steady(host, 'removal deleted');
});

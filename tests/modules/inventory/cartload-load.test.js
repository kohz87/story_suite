// A story mount or cart holds things (static rule mark `cartLoad`, made-up people and animals).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, notUsed, stacksNamed } from './bag-flow.helpers.js';

async function story(t, lines) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
  await host.send('Go.', reply('Loaded.', lines));
  return host;
}
const load = host => host.sdk.query('inventory.loads')[0];

test('probe', async t => {
  const host = await story(t, ['+ mount Peat handcart | kind: cart | where: led by you', '+ item Dried plums | qty: 3 | on: Peat handcart']);
  console.log(notUsed(host), stacksNamed(host, 'Dried plums'), load(host));
});

test('probe 2', async t => {
  const host = await story(t, ['+ mount Peat handcart | kind: cart | where: led by you', '+ item Dried plums | qty: 3 | on: Peat handcart', '+ item Crossbow bolts | qty: 12', '+ item Quiver | kind: bag', '+ item Canvas shoulder-satchel | kind: bag', '+ item Patched leather quiver | qty: 1', '+ item Pears | in: Quiver']);
  console.log(notUsed(host));
  console.log(Object.values(host.head().domains.inventory.stacks).map(s => [s.def, s.qty, s.carry, s.in]), Object.values(host.head().domains.inventory.defs).map(d=>[d.name,d.kind,d.slot,d.stack]));
  await host.send('Stable.', reply('Stabled.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
  console.log(load(host).load, notUsed(host));
  await host.send('Eat.', reply('Eat.', ['~ item Dried plums | note: sweet', '- item Dried plums']));
  console.log(notUsed(host), Object.values(host.head().domains.inventory.stacks).map(s => [s.def, s.qty, s.note, s.on]));
});

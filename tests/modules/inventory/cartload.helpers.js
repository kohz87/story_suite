// Shared by the cartload Bag text tests: a chat with a story mount carrying things, and planning / saving a Bag text edit against it (made-up names).
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

export const LINES = [
  '+ mount Piebald ox | kind: ox | where: with the party',
  '+ item Rope x2',
  '+ item Dried plums | qty: 3 | on: Piebald ox',
  '+ item Sack of barley | on: Piebald ox',
  '+ item Oat flour | qty: 2 | in: Sack of barley',
];

export async function story(t, lines = LINES) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
  await host.send('Go.', reply('Loaded.', lines));
  return host;
}
export const modelOf = host => host.sdk.query('inventory.bagEdit', { people: [] });
export function planned(host, change = text => text) {
  const model = modelOf(host);
  const start = bagText(model, { reader: 'Marlow' });
  return { model, start, text: change(start.text), plan: planBagText(model, start, change(start.text), { reader: 'Marlow', people: model.people }) };
}
export async function save(host, change) {
  const { plan } = planned(host, change);
  assert.deepEqual(plan.errors, []);
  const answer = await saveBagText({ command: (type, payload) => host.sdk.command(type, payload) }, plan.payload, plan.mounts);
  assert.notEqual(answer?.ok, false, answer?.message);
  return plan;
}
export const stack = (host, name) => stacksNamed(host, name)[0];
export const load = host => host.sdk.query('inventory.loads')[0].load;
export async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.scene.mounts, from.head().domains.inventory, from.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}


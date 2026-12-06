// A full Bag through the real pipeline (made-up names): you with loose and worn things, a bag with things, a mule with the party carrying a pannier with things; a
// companion with a keepsake, her own clothes loose and her own satchel with things; a stabled cart at a place with things; your things at another place.
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

export const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
export const WHO = [{ id: SAI.id, name: SAI.name }];

export async function fullBag(t) {
  const host = await fresh(t);
  await writePeople(host, [SAI]);
  await host.send('Kit.', reply('You pack.', [
    '~ place Tollhouse | kind: house',
    '+ item Rope x3', '+ item Brass whistle', '+ item Wool tunic | slot: body | equipped',
    '+ item Leather pack', '+ item Flint | in: Leather pack', '+ item Dried plums | qty: 3 | in: Leather pack',
    '+ mount Grey mule | kind: mule | where: with the party', '+ item Pannier | kind: bag | on: Grey mule', '+ item Oats | qty: 2 | in: Pannier',
    '+ mount Peat handcart | kind: cart | where: with the party', '+ item Barley | qty: 4 | on: Peat handcart', '+ item Tin lantern | on: Peat handcart',
    '+ item Iron sword | to: Sai', '+ item Linen shirt | to: Sai', '+ item Canvas satchel | kind: bag | to: Sai', '+ item Hinged slate | to: Sai', '+ item Chalk | to: Sai',
    '+ item Spare boots', '+ item Fishing line',
  ]));
  await host.send('Stable.', reply('You stable the cart and leave things at the hollow.', [
    '~ mount Peat handcart | where: stabled at Reed Barn', '~ place Fern Hollow | kind: village',
    '- item Spare boots | left at: Fern Hollow', '- item Fishing line | left at: Fern Hollow',
  ]));
  return host;
}

export const modelOf = host => host.sdk.query('inventory.bagEdit', { people: WHO });
export const textOf = host => bagText(modelOf(host), { reader: 'Rav' });
export function planOf(host, change = text => text) {
  const model = modelOf(host);
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), { reader: 'Rav', people: model.people });
}
export async function saveOf(host, change) {
  const plan = planOf(host, change);
  assert.deepEqual(plan.errors, []);
  const answer = await saveBagText({ command: (type, payload) => host.sdk.command(type, payload, { cause: 'ui' }) }, plan.payload, plan.mounts);
  assert.notEqual(answer?.ok, false, answer?.message);
  return plan;
}
const picture = host => JSON.stringify([host.head().domains.scene.mounts, host.head().domains.inventory, host.sdk.query('inventory.loads'), host.head().domains.people?.npcs ?? null]);
export async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

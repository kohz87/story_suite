// An older chat's slots (H26): stacks the story put on at a slot keep it stored, and nothing reads it: the Bag text lists them under your
// Equipment with no slot, the Equipped line has no tags, armour is read by name; a Bag Save naming them, a story line and the reader's
// Wear keep replay equal to live through a rebuild, a reload, a swipe and back, a Re-read and a middle delete; no reply is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, indexOf, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const picture = host => JSON.stringify(host.head().domains.inventory);
async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}
const textOf = host => bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text;
async function save(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  const made = planBagText(model, start, change(start.text), { reader: 'Rav', people: [] });
  assert.deepEqual(made.errors, []);
  const result = await host.sdk.command('inventory.bagEdit', made.payload);
  assert.equal(result.ok, true, result.message);
}

async function older(t) {
  const host = await fresh(t);
  await host.send('Gear up.', reply('Armed.', ['+ item Iron Sword | kind: weapon | equipped: weapon', '+ item Mail shirt | kind: armour | equipped: body', '+ item Traveller\'s robe | kind: armour', '+ item Rope x2']));
  return host;
}

test('stored slots stay stored and are never shown: the Bag text, the Equipped line, armour by name', async t => {
  const host = await older(t);
  assert.deepEqual([stacksNamed(host, 'Iron Sword')[0].equipped, stacksNamed(host, 'Mail shirt')[0].equipped], ['weapon', 'body'], 'as an older chat stored them');
  assert.match(textOf(host), /\[Inventory > Rav > Equipment\]\nIron Sword \| 1 \|\nMail shirt \| 1 \|/);
  // (the reader's Wear of a second body piece: worn too, nothing put away)
  const robe = stacksNamed(host, 'Traveller\'s robe')[0];
  assert.equal((await host.sdk.command('item.equip', { stack: robe.id, owner: 'party' })).ok, true);
  assert.equal(stacksNamed(host, 'Mail shirt')[0].equipped, 'body', 'the mail stays on');
  const sent = (await host.send('Go on.', 'You go on.')).request.chat.map(entry => entry.content ?? '').join('\n');
  const line = sent.split('\n').find(row => row.startsWith('Equipped:'));
  assert.equal(line.includes('['), false, line);
  assert.deepEqual(host.sdk.query('inventory.armour', {}), { owner: 'party', armour: true, shield: false, armourItem: 'Mail shirt', shieldItem: null });
  await same(t, host, 'worn');
});

test('a Save naming slotted gear, then a swipe, a Re-read and a middle delete: replay equals live and nothing is refused', async t => {
  const host = await older(t);
  await host.send('Rest.', reply('Rested.', ['+ coin 1']));
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  await save(host, text => text.replace('Mail shirt | 1 |', 'Riveted mail shirt (rare) | 1 | dented').replace('Rope | 2 |', '').replace('[Inventory > Rav > Equipment]', '[Inventory > Rav > Equipment]\nRope | 2 | coiled on the hip'));
  const mail = stacksNamed(host, 'Riveted mail shirt')[0];
  assert.deepEqual([mail.equipped, host.head().domains.inventory.defs[mail.def].rarity], ['body', 'rare']);
  assert.equal(stacksNamed(host, 'Rope')[0].equipped, 'worn', 'goods worn with no slot');
  const saved = await same(t, host, 'saved');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), saved);
  assert.equal((await host.turn.reread(indexOf(host, 'Armed.'))).ok, true);
  assert.equal(await same(t, host, 're-read'), saved, 'the Save is not refused on a Re-read');
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await host.st.deleteMessage(indexOf(host, 'Rested.'));
  await same(t, host, 'middle delete');
  assert.equal(stacksNamed(host, 'Riveted mail shirt').length, 1, 'the Save survives the delete of another reply');
});

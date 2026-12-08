// The Bag grouped by person through the real pipeline: a companion's keepsake becomes a stack of theirs and back, a stack goes from you to
// them and back, the keepsake cap refuses, and each Save equals a rebuild and a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const picture = host => JSON.stringify([host.head().domains.inventory, host.sdk.query('inventory.loads'), host.head().domains.people?.npcs ?? null]);

async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

async function story(t, keepsakes = [{ name: 'Lucky coin', description: 'a bent copper' }]) {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', ['+ item Rope x3', '+ item Whistle']));
  await writePeople(host, [{ ...SAI, keepsakes }]);
  return host;
}

// The window's Save: the text now, the edit typed, the plan it makes and the command it sends.
async function save(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [{ id: SAI.id, name: SAI.name }] });
  const start = bagText(model, { reader: 'Rav' });
  const plan = planBagText(model, start, change(start.text), { reader: 'Rav', people: model.people });
  assert.deepEqual(plan.errors, []);
  return { plan, result: plan.payload ? await host.sdk.command('inventory.bagEdit', plan.payload, { cause: 'ui' }) : { ok: true } };
}
const textOf = host => bagText(host.sdk.query('inventory.bagEdit', { people: [{ id: SAI.id, name: SAI.name }] }), { reader: 'Rav' }).text;

test('a keepsake moved to their Inventory is their stack, not yours, and back to their Equipment it is a keepsake again', async t => {
  const host = await story(t);
  const out = await save(host, text => text.replace('\nLucky coin | 1 | a bent copper', '').replace('[Inventory > Sai | 30]', '[Inventory > Sai | 30]\nLucky coin | 1 | a bent copper'));
  assert.equal(out.result.ok, true, out.result.message);
  assert.deepEqual([kept(host, 'Sai'), stacksNamed(host, 'Lucky coin').map(stack => stack.owner)], [[], [SAI.id]]);
  assert.match(textOf(host), /\[Inventory > Sai \| 30\]\nLucky coin \| 1 \|/);
  assert.equal((await save(host, text => text)).plan.payload, null, 'the new text saves no ops');
  await same(t, host, 'to their Inventory');
  const back = await save(host, text => text.replace(/Lucky coin \| 1 \|[^\n]*\n/, '').replace('[Inventory > Sai > Equipment]', '[Inventory > Sai > Equipment]\nLucky coin | 1 |'));
  assert.equal(back.result.ok, true, back.result.message);
  assert.deepEqual([kept(host, 'Sai').map(row => row[0]), stacksNamed(host, 'Lucky coin').length], [['Lucky coin'], 0]);
  await same(t, host, 'back to their Equipment');
});

test('a stack of yours moved under them is theirs, and moved back is yours', async t => {
  const host = await story(t);
  const out = await save(host, text => text.replace('Whistle | 1 |\n', '').replace('[Inventory > Sai | 30]', '[Inventory > Sai | 30]\nWhistle | 1 |'));
  assert.equal(out.result.ok, true, out.result.message);
  assert.equal(stacksNamed(host, 'Whistle')[0].owner, SAI.id);
  await same(t, host, 'lent');
  const back = await save(host, text => text.replace('Whistle | 1 |\n', '').replace('[Inventory > Rav]', '[Inventory > Rav]\nWhistle | 1 |'));
  assert.equal(back.result.ok, true, back.result.message);
  assert.equal(stacksNamed(host, 'Whistle')[0].owner, 'party');
  await same(t, host, 'taken back');
});

test('a companion who keeps as many keepsakes as they can takes no more: the Save is refused and nothing changes', async t => {
  const full = Array.from({ length: 12 }, (_, n) => ({ name: `Trinket ${n + 1}`, description: 'small' }));
  const host = await story(t, full);
  const before = picture(host);
  const out = await save(host, text => text.replace('Whistle | 1 |\n', '').replace('[Inventory > Sai > Equipment]', '[Inventory > Sai > Equipment]\nWhistle | 1 |'));
  assert.equal(out.result.ok, false);
  assert.match(out.result.message, /Sai already keeps as many keepsakes as they can/);
  assert.equal(picture(host), before);
});

test('a keepsake moved to their Inventory while you are at your own limit is not refused: it never becomes yours', async t => {
  const host = await story(t);
  const full = await save(host, text => text.replace('[Inventory > Rav]', '[Inventory > Rav | 4]'));
  assert.equal(full.result.ok, true, full.result.message);
  const out = await save(host, text => text.replace('\nLucky coin | 1 | a bent copper', '').replace('[Inventory > Sai | 30]', '[Inventory > Sai | 30]\nLucky coin | 1 | a bent copper'));
  assert.equal(out.result.ok, true, out.result.message);
  assert.deepEqual(stacksNamed(host, 'Lucky coin').map(stack => stack.owner), [SAI.id]);
  await same(t, host, 'at the limit');
});

test('a bag with the name of one you have can be made for a companion (two Field satchels, one each)', async t => {
  const host = await story(t);
  const mine = await save(host, text => text.replace('[Inventory > Rav > Equipment]', '[Inventory > Rav > Field satchel | 5]\n\n[Inventory > Rav > Equipment]'));
  assert.equal(mine.result.ok, true, mine.result.message);
  const theirs = await save(host, text => `${text.trimEnd()}\n\n[Inventory > Sai > Field satchel | 5]\n`);
  assert.equal(theirs.result.ok, true, theirs.result.message);
  assert.deepEqual(stacksNamed(host, 'Field satchel').map(stack => stack.owner).sort(), ['npc_sai00001', 'party']);
  const again = await save(host, text => text);
  assert.equal(again.plan.payload, null, 'the text it writes saves nothing');
  await same(t, host, 'two satchels');
});

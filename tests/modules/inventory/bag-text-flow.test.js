// A Bag text edit through the real pipeline (H20): one typical edit (a rename, a count, a new group, a new item, a move to a place and a
// keepsake taken back) saved as one inventory.bagEdit, then a swipe, a swipe back, a Re-read, a middle delete and a rewind, each equal to a
// rebuild and a reload of the chat. And a renamed copy named back points at the item it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, same, indexOf, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { editTableRow } from '../../../modules/inventory/bag-table-row-edit.js';
import { plainCtx, inventoryOf, def, stack } from './bag-edit.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const LINES = ['+ item Rope x3', '+ item Arrows x12', '+ item Bread | qty: 3'];

async function story(t) {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', LINES));
  await writePeople(host, [{ ...SAI, keepsakes: [{ name: 'Lucky coin', description: 'a bent copper' }] }]);
  return host;
}

// The window's Save: the Bag as text, the edit the reader types, and the one payload it makes.
function typicalEdit(host) {
  const people = [{ id: SAI.id, name: SAI.name }];
  const model = host.sdk.query('inventory.bagEdit', { people });
  const start = bagText(model, { reader: 'Rav' });
  const ctx = { reader: 'Rav', people: model.people };
  let text = start.text.replace(/^\[Equipment > Sai\]\nLucky coin \| 1 \| a bent copper\n\n/m, '');
  text = text.replace(/^Rope \| 3 \|$/m, 'Hemp rope | 3 | coiled').replace(/^Bread \| 3 \|$/m, 'Bread | 2').replace(/^Arrows \| 12 \|\n?/m, '');
  text = `${text}\n\n[Carried > Gear > Ammunition]\nArrows | 12\nLucky coin | 1\nTorch | 2 | pitch-soaked\n\n[Left at > Stray Oar]\nBread | 2`.replace(/^Bread \| 2\n/m, '');
  const plan = planBagText(model, start, text, ctx);
  assert.deepEqual(plan.errors, [], text);
  return plan.payload;
}

test('a typical text edit is one Save: what the text says is what the Bag holds, and a rebuild and a reload agree', async t => {
  const host = await story(t);
  const result = await host.sdk.command('inventory.bagEdit', typicalEdit(host));
  assert.equal(result.ok, true, result.message);
  assert.equal(stacksNamed(host, 'Rope').length, 0);
  assert.equal(stacksNamed(host, 'Hemp rope')[0].qty, 3);
  assert.equal(stacksNamed(host, 'Bread')[0].place, 'Stray Oar');
  assert.equal(stacksNamed(host, 'Bread')[0].qty, 2);
  assert.equal(stacksNamed(host, 'Torch')[0].qty, 2);
  assert.equal(stacksNamed(host, 'Lucky coin').length, 1);
  assert.deepEqual(kept(host, 'Sai'), []);
  const defs = host.head().domains.inventory.defs;
  assert.deepEqual(defs[stacksNamed(host, 'Arrows')[0].def].path, ['Gear', 'Ammunition']);
  await same(t, host, 'saved');
});

test('swipe, swipe back, Re-read, middle delete and rewind keep the text edit equal to a rebuild and a reload', async t => {
  const host = await story(t);
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  assert.equal((await host.sdk.command('inventory.bagEdit', typicalEdit(host))).ok, true);
  const saved = await same(t, host, 'saved');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  assert.equal(stacksNamed(host, 'Torch').length, 0, 'the Save went with the reply it was made on');
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), saved);
  assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
  await same(t, host, 're-read');
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await host.st.deleteMessage(indexOf(host, 'Walked.'));
  await same(t, host, 'a middle reply deleted');
  const entry = host.sdk.receipts().find(row => row.receipt?.summary === 'You reorganise the Bag.') ?? host.sdk.receipts().at(-1);
  await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
  await same(t, host, 'rewound');
});

test('a renamed copy of an item someone else holds can be named back: the stack points at the item again', () => {
  const inv = inventoryOf({ defs: [def('story/rope', 'Rope')], stacks: [stack('s-mine', 'story/rope', 2), stack('s-theirs', 'story/rope', 1, { owner: 'npc_kai' })] });
  editTableRow(plainCtx(), inv, 's-mine', { name: 'Hemp rope' });
  assert.notEqual(inv.stacks['s-mine'].def, 'story/rope', 'a copy of its own');
  assert.equal(inv.defs['story/rope'].name, 'Rope', 'their rope keeps its name');
  editTableRow(plainCtx(), inv, 's-mine', { name: 'Rope' });
  assert.equal(inv.stacks['s-mine'].def, 'story/rope');
});

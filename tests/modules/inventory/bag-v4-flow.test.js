// Bag v4 through the real pipeline (H22): a typical Bag text edit (a carrier made for a companion with a load on it, a keepsake taken back, a
// thing stored at a place, a base limit), the story's "| mount", "| on:" and stabling lines, and out-of-reach things; each equal to a rebuild
// and a reload after a swipe, a swipe back, a Re-read, a middle delete and a rewind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, indexOf, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const picture = host => JSON.stringify([host.head().domains.inventory, host.sdk.query('inventory.loads'), host.head().domains.people?.npcs ?? null]);

// A rebuild and a reload give the inventory, the loads and the people the live chat has.
async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}

async function story(t) {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', ['+ item Rope x3', '+ item Arrows x12', '+ item Bread | qty: 3']));
  await writePeople(host, [{ ...SAI, keepsakes: [{ name: 'Lucky coin', description: 'a bent copper' }] }]);
  return host;
}

// The window's Save: the Bag as text, the edit the reader types, and the one payload it makes.
function edit(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [{ id: SAI.id, name: SAI.name }] });
  const start = bagText(model, { reader: 'Rav' });
  const plan = planBagText(model, start, change(start.text), { reader: 'Rav', people: model.people });
  assert.deepEqual(plan.errors, [], change(start.text));
  return plan.payload;
}
const typical = text => `${text.replace(/Lucky coin \| 1 \| a bent copper\n?/, '').replace('[Inventory > Sai | 30]', '[Inventory > Sai | 35]')
  .replace('Rope | 3 |', 'Hemp rope | 3 | coiled\nLucky coin | 1 | a bent copper').replace('Arrows | 12 |\n', '').replace('Bread | 3 |\n', '')}
[Inventory > Sai > Grey pony | 30]\nArrows | 12\n\n[Place > Stray Oar]\nBread | 3`;

test('a typical text edit is one Save: a carrier for a companion with its load, a keepsake back, a thing stored, a base limit', async t => {
  const host = await story(t);
  const result = await host.sdk.command('inventory.bagEdit', edit(host, typical));
  assert.equal(result.ok, true, result.message);
  const [pony] = stacksNamed(host, 'Grey pony');
  assert.deepEqual([pony.owner, pony.carry], [SAI.id, 30]);
  assert.deepEqual(stacksNamed(host, 'Arrows').map(stack => [stack.owner, stack.in]), [[SAI.id, pony.id]]);
  assert.equal(stacksNamed(host, 'Bread')[0].place, 'Stray Oar');
  assert.equal(stacksNamed(host, 'Hemp rope')[0].qty, 3);
  assert.equal(stacksNamed(host, 'Lucky coin')[0].owner, 'party');
  assert.deepEqual(kept(host, 'Sai'), []);
  assert.deepEqual(host.head().domains.inventory.limits, { [SAI.id]: 35 });
  const loads = host.sdk.query('inventory.loads');
  assert.deepEqual(loads.map(row => [row.owner, row.limit]), [['party', 30], [SAI.id, 65]]);
  assert.equal(loads[1].load, 12 + 1, 'the arrows and the pony');
  await same(t, host, 'saved');
  const again = bagText(host.sdk.query('inventory.bagEdit', { people: [{ id: SAI.id, name: SAI.name }] }), { reader: 'Rav' }).text;
  assert.match(again, /\[Inventory > Sai \| 35\]\n\n\[Inventory > Sai > Equipment\]\nPurse: 0 gold\n\n\[Inventory > Sai > Grey pony \| 30\]\nArrows \| 12 \|/);
  assert.match(again, /\[Place > Stray Oar\]\nBread \| 3 \|/);
});

test('swipe, swipe back, Re-read, middle delete and rewind keep the text edit equal to a rebuild and a reload', async t => {
  const host = await story(t);
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  assert.equal((await host.sdk.command('inventory.bagEdit', edit(host, typical))).ok, true);
  const saved = await same(t, host, 'saved');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  assert.equal(stacksNamed(host, 'Grey pony').length, 0, 'the Save went with the reply it was made on');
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

test('the story\'s mount: "| mount" makes it, "| on:" loads it, "left at" stables it with its load, and it is taken again only when you are there', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('The fair.', ['+ item Brown mare | mount', '+ item Saddlebags | on: Brown mare', '+ item Wool blanket | qty: 2 | on: Brown mare']));
  const [mare] = stacksNamed(host, 'Brown mare');
  assert.deepEqual([mare.mount, mare.carry, mare.qty], [true, 40, 1]);
  assert.deepEqual(stacksNamed(host, 'Saddlebags').map(stack => stack.in), [mare.id]);
  assert.equal(host.sdk.query('items.carry').capacity, 30 + 40);
  await host.send('Stable.', reply('The stable.', ['- item Brown mare | left at: North-Mire stable']));
  assert.deepEqual(['Brown mare', 'Saddlebags', 'Wool blanket'].map(name => stacksNamed(host, name)[0].place), ['North-Mire stable', 'North-Mire stable', 'North-Mire stable']);
  assert.equal(stacksNamed(host, 'Saddlebags')[0].in, mare.id, 'what it carries stays on it');
  assert.equal(host.sdk.query('items.carry').capacity, 30, 'a stabled mount adds to nobody');
  await host.send('Away.', reply('The road.', ['~ place Mill Road', '+ item Saddlebags | from: North-Mire stable']));
  assert.ok(host.turn.problems().some(row => /out of reach/.test(row.reason ?? row.message ?? '')), JSON.stringify(host.turn.problems()));
  assert.equal(stacksNamed(host, 'Saddlebags')[0].place, 'North-Mire stable');
  await host.send('Back.', reply('Back.', ['~ place North-Mire stable', '+ item Brown mare | from: North-Mire stable']));
  assert.deepEqual(['Brown mare', 'Saddlebags'].map(name => stacksNamed(host, name)[0].place), [undefined, undefined]);
  assert.equal(stacksNamed(host, 'Saddlebags')[0].in, mare.id);
  const live = await same(t, host, 'stabled and back');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  assert.equal(stacksNamed(host, 'Brown mare')[0].place, 'North-Mire stable');
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), live);
  await host.st.deleteMessage(indexOf(host, 'The road.\n'));
  await same(t, host, 'a middle reply deleted');
  assert.equal((await host.turn.reread(indexOf(host, 'The fair.'))).ok, true);
  await same(t, host, 're-read');
});

test('"| on:" a companion\'s mount makes the load theirs; their things are out of reach once they leave', async t => {
  const host = await story(t);
  assert.equal((await host.sdk.command('inventory.bagEdit', edit(host, text => `${text}\n\n[Inventory > Sai > Grey pony | 30]`))).ok, true);
  await host.send('Load.', reply('Loaded.', ['+ item Tent | on: Grey pony']));
  const [pony] = stacksNamed(host, 'Grey pony');
  assert.deepEqual(stacksNamed(host, 'Tent').map(stack => [stack.owner, stack.in]), [[SAI.id, pony.id]]);
  assert.equal(host.sdk.query('inventory.loads')[1].limit, 60);
  await same(t, host, 'loaded');
  await writePeople(host, [{ ...SAI, withYou: false }]);
  await host.send('Use.', reply('Used.', ['- item Tent']));
  assert.equal(stacksNamed(host, 'Tent').length, 1, 'Sai is not with you: the tent is out of reach');
});

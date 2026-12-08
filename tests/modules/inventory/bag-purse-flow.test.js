// The Bag text's purse line through the real pipeline (H25): the Edit opens with the purse first; a changed purse is wallet.set for the
// reader in the same Save as the other changes (one receipt); before the story begins the narrator is told it is the starting purse, after
// the first reply that it is the reader's correction; and the Save is replayed exactly: swipe, swipe back, Re-read, middle delete, rewind,
// rebuild and reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, indexOf, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { TOLD } from '../../../modules/inventory/index.js';
import { TAIL_KEY } from '../../../core/turn.js';

const COINS = { modules: { 'story-block': { coins: [{ name: 'copper', value: 1 }, { name: 'silver', value: 10 }, { name: 'gold', value: 100 }] } } };
const purse = host => host.sdk.query('inventory.wallet').coin ?? 0;
const picture = host => JSON.stringify([host.head().domains.inventory.wallets, host.head().domains.inventory.stacks]);
const tailOf = host => host.st.promptLog.filter(entry => entry.key === TAIL_KEY && entry.value).at(-1).value;

async function begin(t, settings = COINS) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [], settings });
  t.after(() => host.close());
  return host;
}

// The window's Save: the Bag as text, the reader's edit, the one payload; and the Save sent as the window sends it.
function edit(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  const plan = planBagText(model, start, change(start.text), { reader: 'Rav', people: [] });
  assert.deepEqual(plan.errors, [], change(start.text));
  return plan.payload;
}
const save = async (host, change) => {
  const result = await host.sdk.command('inventory.bagEdit', edit(host, change));
  assert.equal(result.ok, true, result.message);
  return result.receipt;
};

async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], { settings: COINS });
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}

test('the Edit opens with the purse first, in the card\'s words', async t => {
  const host = await begin(t);
  await host.send('Kit.', reply('Paid.', ['+ coin 1656', '+ item Rope']));
  const text = bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text;
  assert.match(text, /^Purse: 16 g 5 s 6 c\n\n\[Inventory > Rav\]\nRope \| 1 \|/);
});

test('before the story begins the purse line sets the starting purse, and the narrator is told it is the starting purse', async t => {
  const host = await begin(t);
  assert.equal(host.sdk.query('inventory.bagEdit', { people: [] }).starting, true);
  assert.deepEqual(edit(host, text => text.replace('Purse: 0 c', 'Purse: 7 g')), { purse: { amount: 700, starting: true } });
  const receipt = await save(host, text => text.replace('Purse: 0 c', 'Purse: 7 g'));
  assert.equal(receipt.summary, 'You set the purse to 7 gold.');
  assert.equal(receipt.data.told, TOLD.startPurse);
  assert.equal(purse(host), 700);
  await host.send('Begin.', 'The guild hall.');
  assert.match(tailOf(host), /You set the purse to 7 gold\. \(Starting purse, set before the story began: not money paid or received in the story\.\)/);
  assert.equal(host.sdk.query('inventory.bagEdit', { people: [] }).starting, false, 'after the first reply it is a correction');
});

test('after the first reply the purse and the things change in one Save, told as the reader\'s own correction', async t => {
  const host = await begin(t);
  await host.send('Kit.', reply('Packed.', ['+ coin 40', '+ item Rope x2']));
  const payload = edit(host, text => text.replace('Purse: 4 s', 'Purse: 1 g 5 s').replace('Rope | 2 |', 'Rope | 3 |'));
  assert.deepEqual(payload.purse, { amount: 150 });
  const before = host.sdk.receipts().length;
  const receipt = await save(host, text => text.replace('Purse: 4 s', 'Purse: 1 g 5 s').replace('Rope | 2 |', 'Rope | 3 |'));
  assert.equal(host.sdk.receipts().length, before + 1, 'one reader edit');
  assert.equal(receipt.summary, 'You reorganise the Bag. You set the purse to 1 gold 5 silver.');
  assert.equal(receipt.data.told, `${TOLD.editKit} ${TOLD.editPurse}`);
  assert.deepEqual([purse(host), stacksNamed(host, 'Rope')[0].qty], [150, 3]);
  const only = await save(host, text => text.replace('Purse: 1 g 5 s', 'Purse: 12'));
  assert.deepEqual([only.summary, only.data.told, purse(host)], ['You set the purse to 1 silver 2 copper.', TOLD.editPurse, 12]);
  await save(host, text => text.replace('Purse: 1 s 2 c\n', ''));
  assert.equal(purse(host), 12, 'the line removed changes nothing');
});

test('the purse Save is replayed exactly: swipe, swipe back, Re-read, middle delete, rewind, rebuild and reload', async t => {
  const host = await begin(t);
  await host.send('Kit.', reply('Packed.', ['+ coin 40', '+ item Rope x2']));
  await host.send('Walk.', reply('Walked.', ['+ coin 5']));
  await save(host, text => text.replace('Purse: 4 s 5 c', 'Purse: 2 g').replace('Rope | 2 |', 'Hemp rope | 2 |'));
  const saved = await same(t, host, 'saved');
  assert.equal(purse(host), 200);
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  assert.equal(purse(host), 42, 'the Save went with the reply it was made on');
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), saved);
  assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
  assert.equal(await same(t, host, 're-read'), saved);
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await host.send('Again.', reply('Again.', ['+ coin 3']));
  assert.equal(purse(host), 204);
  await host.st.deleteMessage(indexOf(host, 'Later.\n'));
  assert.equal(purse(host), 203, 'a middle reply after the Save deleted');
  await same(t, host, 'a middle reply deleted');
  const entry = host.sdk.receipts().find(row => /You set the purse/.test(row.receipt?.summary ?? ''));
  await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
  await same(t, host, 'rewound');
  assert.equal(purse(host), 45);
});

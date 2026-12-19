// The `itemHead` rule mark (static: set on a reply's first live capture; owner, 15 Dec): a `- item` / `~ item` line whose name is no item's and near
// none takes the one item in its reach whose name ends on the same word, and the receipt says which. Several such items are refused naming them;
// an older reply refuses as before; swipe, Re-read, rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, notUsed, same, stacksNamed } from './bag-flow.helpers.js';
import { sameHead } from '../../../modules/inventory/story-parts/near-names.js';

const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
const qty = (host, name) => stacksNamed(host, name).reduce((sum, stack) => sum + stack.qty, 0);
// An older reply: every rule mark it would get except `itemHead`.
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('itemHead')) names.splice(names.indexOf('itemHead'), 1);
    return setRuleMarks(index, names);
  };
  return () => { host.store.setRuleMarks = setRuleMarks; };
}
async function stocked(t) {
  const host = await fresh(t);
  await host.send('Arm.', reply('You arm.', ['+ item Leather harness | kind: bag', '+ item Balanced throwing-spikes | qty: 6 | kind: weapon | in: Leather harness | desc: Six flat, heavy iron throwing-spikes', '+ item Bone-handled carving knife | kind: weapon | desc: an old knife with a bone haft', '+ item Leaf-balanced throwing knives | qty: 2 | kind: weapon']));
  return host;
}

test('same head: the last word, singular, before any " of ", without case or hyphens', () => {
  assert.equal(sameHead('Iron throwing-spikes', 'Balanced throwing-spikes'), true);
  assert.equal(sameHead('iron spike', 'Balanced throwing-spikes'), true);
  assert.equal(sameHead('Ledger of Debts', 'Red ledger'), true);
  assert.equal(sameHead('Steel knife', 'Leaf-balanced throwing knives'), false, 'knives is not read as knife');
  assert.equal(sameHead('Throwing-spike harness', 'Balanced throwing-spikes'), false);
  assert.equal(sameHead('Ox', 'Grey ox'), false, 'a word under three letters is no head');
});

test('a new reply: the one item of the same kind is lost and the receipt names it; swipe, Re-read, rebuild and reload equal live', async t => {
  const host = await stocked(t);
  await host.send('Swap.', reply('You swap them.', ['- item Iron throwing-spikes | qty: 6']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(qty(host, 'Balanced throwing-spikes'), 0);
  assert.match(receipts(host), /Iron throwing-spikes → Balanced throwing-spikes: Lost Balanced throwing-spikes ×6/);
  await host.swipe(reply('You keep two.', ['- item Iron throwing-spikes | qty: 4']));
  assert.equal(qty(host, 'Balanced throwing-spikes'), 2, 'the swipe decides anew');
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(qty(host, 'Balanced throwing-spikes'), 2, 'the Re-read');
  await same(t, host, 'head');
});

test('a new reply: two items of that kind are refused naming them; a gain is a new item', async t => {
  const host = await stocked(t);
  await host.send('Cut.', reply('You cut.', ['+ item Folding knife | kind: weapon | note: an old knife', '~ item Old knife | note: dull']));
  assert.match(notUsed(host).join('\n'), /There is no Old knife in the inventory; it could be Bone-handled carving knife or Folding knife/);
  await host.send('Buy.', reply('You buy.', ['+ item Iron throwing-spikes | qty: 1']));
  assert.equal(qty(host, 'Iron throwing-spikes'), 1);
  assert.equal(qty(host, 'Balanced throwing-spikes'), 6);
});

test('never a thing of that kind the item is not said to be, a near item out of reach, a mount, or a bag with something in it', async t => {
  const host = await fresh(t);
  await host.send('Stock.', reply('You stock up.', ['+ item Healing potion | left at: Old Mill', '+ item Mana potion | kind: consumable', '+ item Steel sword | kind: weapon', '+ item Gold ring', '+ item Grey mule | mount | desc: a grey pack mule', '+ item Leather bag | kind: bag | desc: a travel bag', '+ item Rope | in: Leather bag']));
  await host.send('Use.', reply('You use them.', ['- item Small healing potion', '- item Iron sword', '- item Ring of fire', '- item Pack mule', '- item Travel bag']));
  const why = notUsed(host).join('\n');
  for (const name of ['Small healing potion', 'Iron sword', 'Ring of fire', 'Pack mule', 'Travel bag']) assert.match(why, new RegExp(`There is no ${name}`), name);
  for (const name of ['Mana potion', 'Steel sword', 'Gold ring', 'Leather bag', 'Rope']) assert.equal(qty(host, name), 1, name);
});

test('the name must be said of the item as a phrase, not word by word', async t => {
  const host = await fresh(t);
  await host.send('Stock.', reply('You stock up.', ['+ item Steel sword | kind: weapon | desc: a steel sword with an iron crossguard', '+ item Mana potion | kind: consumable | note: bought beside the healing draughts']));
  await host.send('Use.', reply('You use them.', ['- item Iron sword', '- item Healing potion']));
  assert.match(notUsed(host).join('\n'), /There is no Iron sword[\s\S]*There is no Healing potion/);
  assert.equal(qty(host, 'Steel sword'), 1);
  assert.equal(qty(host, 'Mana potion'), 1);
});

test('an older reply refuses as before, live and on Re-read', async t => {
  const host = await stocked(t);
  const restore = older(host);
  await host.send('Swap.', reply('You swap them.', ['- item Iron throwing-spikes | qty: 6']));
  restore();
  assert.match(notUsed(host).join('\n'), /There is no Iron throwing-spikes in the inventory/);
  assert.equal(qty(host, 'Balanced throwing-spikes'), 6);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(qty(host, 'Balanced throwing-spikes'), 6, 'the Re-read reads it as its reply did');
  await same(t, host, 'older');
});

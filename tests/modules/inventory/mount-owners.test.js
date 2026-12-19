// The `mountOwners` rule mark (static: set on a reply's first live capture; owner, 15 Dec, made-up names): a mount or cart with the party whose
// `where` names a companion as rider or leader adds to that companion's limit, and what is loaded on it is their load; the reader's limit has
// only theirs. Every place that says a limit agrees (the Bag's chips, the Edit's preview, items.carry); each mount is counted once. A story
// line is held to the reader's limit without the companion's mount; an older reply's line counts it as the reader's, live and on Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, same, stacksNamed, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { kindCarry } from '../../../modules/inventory/gear/carry.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const people = [{ id: WREN.id, name: WREN.name }];
const qty = (host, name) => stacksNamed(host, name).reduce((sum, stack) => sum + stack.qty, 0);
const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
const loads = host => host.sdk.query('inventory.loads').map(row => [row.name, row.load, row.limit]);

async function story(t, lines, settings = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [], settings });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
  await writePeople(host, [WREN]);
  await host.send('Go.', reply('Loaded.', lines));
  return host;
}
// An older reply: every rule mark it would get except `mountOwners`.
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('mountOwners')) names.splice(names.indexOf('mountOwners'), 1);
    return setRuleMarks(index, names);
  };
  return () => { host.store.setRuleMarks = setRuleMarks; };
}

test('a companion\'s mount adds to their limit and its load is theirs; yours stay yours; the preview and items.carry agree; replay equals live', async t => {
  const host = await story(t, ['+ mount Piebald ox | kind: ox | where: with the party', '+ mount Sleet | kind: horse | where: led by Wren',
    '+ item Rope x2', '+ item Sack of oats | qty: 3 | on: Sleet']);
  const [you, wren] = host.sdk.query('inventory.loads');
  assert.deepEqual([you.limit, wren.limit], [30 + kindCarry('ox'), 30 + kindCarry('horse')]);
  assert.deepEqual([you.load, wren.load], [2, 3], 'the oats on Sleet weigh on Wren, not on you');
  assert.deepEqual([you, wren].map(row => row.carriers.filter(c => c.kind === 'mount').map(c => c.name)), [['Piebald ox'], ['Sleet']], 'each mount once');
  const carry = host.sdk.query('items.carry', {});
  assert.deepEqual([carry.capacity, carry.load], [you.limit, you.load]);
  const model = host.sdk.query('inventory.bagEdit', { people });
  assert.deepEqual(model.mounts.map(row => row.name), ['Piebald ox']);
  const start = bagText(model, { reader: 'Marlow' });
  const plan = planBagText(model, start, start.text, { reader: 'Marlow', people: model.people });
  assert.deepEqual(textLoads(plan.parsed, model, 'Marlow').map(row => [row.load, row.limit]), [[you.load, you.limit], [wren.load, wren.limit]], 'the Edit says the same');
  await same(t, host, 'owners');
});

test('the first rider named decides: you, or nobody named, is yours; Wren first is Wren\'s; stabled is nobody\'s; a story line agrees', async t => {
  const host = await story(t, ['+ mount Ash | kind: horse | where: with the party, ridden by Marlow', '+ mount Dun | kind: pony | where: stabled at the Reed Barn',
    '+ mount Cob | kind: horse | where: led on a halter by Wren', '+ mount Bay | kind: horse | where: ridden by Marlow and Wren', '+ mount Roan | kind: pony | where: ridden by Wren and Marlow', '+ mount Grey | kind: pony | where: Marlow, Wren']);
  assert.deepEqual(loads(host).map(row => row[2]), [30 + kindCarry('horse') * 3, 30 + kindCarry('pony') * 2], '"led on a halter by" names no rider: yours, as before; a bare list reads only the names the chat holds');
  await host.send('Buy.', reply('You buy.', [`+ item Iron bar | qty: ${30 + kindCarry('horse') * 3}`]));
  assert.doesNotMatch(receipts(host), /past what you can carry/, 'the story line reads the same limit as the Bag');
});

test('a story line is held to your limit without a companion\'s mount; an older reply counts it as yours, live and on Re-read', async t => {
  const lines = ['+ mount Sleet | kind: horse | where: led by Wren'];
  const host = await story(t, lines);
  await host.send('Buy.', reply('You buy.', ['+ item Iron bar | qty: 40']));
  assert.match(receipts(host), /past what you can carry/, 'Sleet is Wren\'s: 40 is past your 30');
  const old = await story(t, lines);
  const restore = older(old);
  await old.send('Buy.', reply('You buy.', ['+ item Iron bar | qty: 40']));
  restore();
  assert.doesNotMatch(receipts(old), /past what you can carry/, 'the older reply had Sleet on your limit');
  assert.equal((await old.sdk.reread(old.store.headIndex())).ok, true);
  assert.doesNotMatch(receipts(old), /past what you can carry/, 'the Re-read reads it as its reply did');
  assert.equal(qty(old, 'Iron bar'), 40);
  await same(t, old, 'older');
});

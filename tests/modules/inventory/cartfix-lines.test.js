// Fix round for the cartLoad lines (made-up names): near container names go one way and need the head noun, a thing put in a bag leaves the mount, a stabled
// mount's load is out of reach of gifts and of `in:`, a companion's bag loaded on a mount becomes the party's, and a count change on a stabled cart is no strain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, fresh, notUsed, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';
import { boxNear } from '../../../modules/inventory/story-parts/item-box-near.js';
import { isGear } from '../../../modules/inventory/story-parts/gift-kind.js';
import { same } from './cartload.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const CART = ['+ mount Peat handcart | kind: cart | where: led by you'];
const one = (host, name) => stacksNamed(host, name)[0];
const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
async function started(t, lines = CART, people = []) {
  const host = await fresh(t);
  if (people.length) await writePeople(host, people);
  await host.send('Go.', reply('The yard.', ['~ place Tollhouse | kind: house', ...lines]));
  return host;
}

test('a near container name: every word written in its name, and the name ends in a word written', () => {
  assert.equal(boxNear('Quiver', 'Patched leather quiver'), true);
  assert.equal(boxNear('Leather quiver', 'Patched leather quiver'), true);
  assert.equal(boxNear('Chest', 'Leather chest guard'), false);
  assert.equal(boxNear('Belt pouch', 'Belt'), false);
  assert.equal(boxNear('Belt', 'Belt pouch'), false);
  assert.equal(boxNear('Handcart', 'Iron-hubbed handcart'), true);
});

test('in: a worn chest guard is not the Chest, a Belt is not the Belt pouch; a quiver is still found by a short name', async t => {
  const host = await started(t, ['+ item Leather chest guard | slot: body | equipped', '+ item Belt', '+ item Patched leather quiver', '+ item Gold ring | in: Chest', '+ item Copper coins | qty: 3 | in: Belt pouch', '+ item Iron arrows | qty: 4 | in: Quiver', '+ item Silver ring | in: Chest guard']);
  assert.equal(one(host, 'Gold ring').in, undefined, 'not in the chest guard');
  assert.equal(one(host, 'Copper coins').in, undefined, 'not in the Belt');
  assert.equal(one(host, 'Silver ring').in, undefined, 'a worn piece is no container, even by its last word');
  assert.equal(one(host, 'Iron arrows').in, one(host, 'Patched leather quiver').id);
  assert.match(notUsed(host).join('\n'), /You carry no Chest to put it in/);
});

test('on: a mount found by a short name needs its head noun too', async t => {
  const host = await started(t, ['+ mount Piebald ox | kind: ox | where: led by you', '+ item Salt | on: Ox', '+ item Rope | on: Piebald']);
  assert.equal(one(host, 'Salt').on, 'm:piebald ox');
  assert.equal(one(host, 'Rope').on, undefined, 'Piebald is not the ox');
});

test('~ item | in: a bag takes the stack off the mount; stabled, the rope is still the reader\'s', async t => {
  const host = await started(t, [...CART, '+ item Rope | on: Peat handcart', '+ item Leather pack']);
  assert.equal(one(host, 'Rope').on, 'm:peat handcart');
  await host.send('Pack.', reply('You pack it.', ['~ item Rope | in: Leather pack']));
  assert.deepEqual([one(host, 'Rope').on, one(host, 'Rope').in], [undefined, one(host, 'Leather pack').id]);
  await host.send('Stable.', reply('You stable the cart.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
  assert.equal(host.sdk.query('inventory.loads')[0].load > 0, true, 'the rope still weighs on you');
  await host.send('Lose.', reply('It frays.', ['- item Rope']));
  assert.equal(stacksNamed(host, 'Rope').length, 0);
  await same(t, host, 'moved into a bag');
});

test('a stabled cart\'s load is out of reach of a gift, and of in: a bag that is on it; at that place it is reachable', async t => {
  const host = await started(t, [...CART, '+ item Tin whistle | on: Peat handcart', '+ item Grain sack | kind: bag | on: Peat handcart', '+ item Barley | qty: 4'], [SAI]);
  await host.send('Stable.', reply('You stable the cart and walk on.', ['~ mount Peat handcart | where: stabled at Reed Barn', '~ place Reed Ford | kind: ford']));
  await host.send('Give.', reply('You try.', ['- item Tin whistle | to: Sai', '+ item Spare rope | on: Peat handcart', '~ item Barley | in: Grain sack']));
  assert.equal(one(host, 'Tin whistle').owner, 'party', 'the whistle is a day away');
  assert.equal(one(host, 'Barley').in, undefined, 'the sack is a day away');
  assert.match(notUsed(host).join('\n'), /There is no Tin whistle in the inventory|out of reach|You carry no Grain sack/);
  await host.send('Back.', reply('Back at the barn.', ['~ place Reed Barn | kind: house', '- item Tin whistle | to: Sai']));
  assert.equal(kept(host, 'Sai').length + (one(host, 'Tin whistle')?.owner === SAI.id ? 1 : 0), 1, 'at the barn it can be given');
  await same(t, host, 'gifts out of reach');
});

test('+ item | in: a bag on a stabled cart is not found', async t => {
  const host = await started(t, [...CART, '+ item Grain sack | kind: bag | on: Peat handcart']);
  await host.send('Stable.', reply('Stabled.', ['~ mount Peat handcart | where: stabled at Reed Barn', '~ place Reed Ford | kind: ford']));
  await host.send('Buy.', reply('You buy barley.', ['+ item Barley | qty: 4 | in: Grain sack']));
  assert.equal(one(host, 'Barley').in, undefined);
  assert.match(notUsed(host).join('\n') + receipts(host), /You carry no Grain sack/);
});

test('a companion\'s bag loaded on a mount becomes the party\'s with what is in it; stabled it is not their load', async t => {
  const host = await started(t, [...CART], [SAI]);
  await host.send('Gifts.', reply('Gifts.', ['+ item Canvas satchel | to: Sai', '+ item Hinged slate | to: Sai']));
  assert.equal(one(host, 'Canvas satchel').owner, SAI.id);
  await host.send('Load.', reply('You load it.', ['~ item Canvas satchel | on: Peat handcart']));
  assert.deepEqual([one(host, 'Canvas satchel').owner, one(host, 'Hinged slate').owner, one(host, 'Canvas satchel').on], ['party', 'party', 'm:peat handcart']);
  await host.send('Stable.', reply('Stabled.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
  const loads = host.sdk.query('inventory.loads');
  assert.equal(loads.find(row => row.name === 'Sai')?.load ?? 0, 0, 'their load has nothing of it');
  await same(t, host, 'loaded');
});

test('~ item | qty: on a stack on a stabled cart does not say encumbered', async t => {
  const host = await started(t, [...CART, '+ item Dried plums | qty: 3 | on: Peat handcart']);
  await host.send('Stable.', reply('Stabled.', ['~ mount Peat handcart | where: stabled at Reed Barn', '~ place Reed Ford | kind: ford']));
  await host.send('More.', reply('More.', ['~ item Dried plums | qty: 400 | left at: Reed Barn']));
  assert.ok(!/encumbered/.test(receipts(host)), receipts(host));
  assert.equal(one(host, 'Dried plums').qty, 400);
});

test('what is a weapon or armour: slot and an armour noun; clothes and accessories are not', () => {
  const gear = [['weapon', 'Iron sword'], ['off-hand', 'Oak shield'], ['body', 'Ringmail coat'], ['head', 'Steel helm'], ['hands', 'Iron gauntlets'], ['body', 'Hardened leather armour'], ['feet', 'Plate boots'], [null, 'Iron greaves']];
  const clothes = [['body', 'Linen tunic'], ['feet', 'Calfskin boots'], ['cloak', 'Wool cloak'], ['head', 'Straw hat'], ['hands', 'Wool gloves'], ['accessory', 'Silver ring'], [null, 'Bread'], [null, 'Pewter plate'], [null, 'Brass scale']];
  for (const [slot, name] of gear) assert.equal(isGear({ slot, name }), true, name);
  for (const [slot, name] of clothes) assert.equal(isGear({ slot, name }), false, name);
});

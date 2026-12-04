// The Bag's rows (H26, one editing place): name with its rarity and armour or shield tags, quantity and description; no buttons of their own,
// tapping the row opens its details.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagLine } from '../../../../ui/tabs/bag/bag-line.js';
import { keepsakeLine } from '../../../../ui/tabs/bag/keepsake-line.js';
import { gearTags } from '../../../../ui/tabs/bag/gear-tags.js';

test('an item row shows name, quantity and description; tapping its name opens its details', () => {
  installFakeDom();
  const opened = [];
  const row = { stack: 'oat', name: 'Oatcake rations', qty: 4, desc: 'days' };
  const el = bagLine(row, { onOpen: picked => opened.push(picked) });
  assert.equal(el.dataset.stack, 'oat');
  assert.equal(el.querySelector('.bag-open').textContent, 'Oatcake rations');
  assert.equal(el.querySelector('.bag-qty').textContent, '4');
  assert.equal(el.querySelector('.bag-desc').textContent, 'days');
  assert.equal(el.querySelectorAll('button').length, 1, 'no Edit or Drop: the Bag is edited in its Edit');
  el.querySelector('.bag-open').click();
  assert.deepEqual(opened, [row]);
});

test('the rarity tag and the armour or shield tag follow the name; a common item that is neither has none', () => {
  installFakeDom();
  const bow = bagLine({ stack: 'b', name: 'Horn-nocked yew bow', qty: 1, desc: '', rarity: 'uncommon' }, {});
  assert.deepEqual(bow.querySelectorAll('.bag-gtag').map(tag => [tag.className, tag.textContent]), [['bag-gtag gt-rarity', 'uncommon']]);
  const coat = bagLine({ stack: 'c', name: 'Boiled leather armour', qty: 1, desc: '', role: 'armour' }, {});
  assert.deepEqual(coat.querySelectorAll('.bag-gtag').map(tag => tag.textContent), ['armour']);
  assert.deepEqual(gearTags({ rarity: 'rare', role: 'shield' }).map(tag => tag.textContent), ['rare', 'shield']);
  assert.deepEqual(gearTags({ rarity: 'common', role: null }), []);
});

test('a stack the head reply changed carries the new edge', () => {
  installFakeDom();
  const el = bagLine({ stack: 'oat', name: 'Oats', qty: 1, desc: '', isNew: true }, {});
  assert.equal(el.classList.contains('bag-new'), true);
  assert.equal(bagLine({ stack: 'x', name: 'X', qty: 1, desc: '', isNew: false }, {}).classList.contains('bag-new'), false);
});

test('an item with no description keeps the cell, empty', () => {
  installFakeDom();
  const el = bagLine({ stack: 'w', name: 'Wire', qty: 3, desc: '' }, {});
  assert.equal(el.querySelector('.bag-desc').textContent, '');
});

test('a keepsake row is its person\'s, quantity one, and opens its details like any row', () => {
  installFakeDom();
  const opened = [];
  const el = keepsakeLine({ name: 'Bracer', description: 'left arm' }, 'npc_sai', { onOpen: row => opened.push(row) }, { rarity: 'rare', where: 'Equipment › Sai' });
  assert.equal(el.dataset.person, 'npc_sai');
  assert.equal(el.dataset.keepsake, 'Bracer');
  assert.equal(el.dataset.stack, undefined);
  assert.equal(el.querySelector('.bag-desc').textContent, 'left arm');
  assert.equal(el.querySelector('.bag-qty').textContent, '1');
  el.querySelector('.bag-open').click();
  assert.deepEqual(opened.map(row => [row.name, row.keep, row.rarity, row.where]), [['Bracer', { person: 'npc_sai', name: 'Bracer' }, 'rare', 'Equipment › Sai']]);
});

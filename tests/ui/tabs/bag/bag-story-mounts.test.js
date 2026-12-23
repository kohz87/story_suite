// The story's mounts in the Bag tab and its Edit window (made-up animals): bars under whoever has them or their place (a stabled one
// folded), also for an owner or place that holds nothing else; Save sends a moved header as `mounts.edit`, with no Bag edit of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { paintLine } from '../../../../ui/tabs/bag/bag-text-paint.js';
import { bagTabTree } from '../../../../ui/select/bag-tree-view.js';
import { makeCtx } from './helpers.js';

const model = () => ({
  items: [], containers: [], places: [], people: [], limits: {}, caps: {}, here: 'Tollhouse', loadLimit: 30, mounts: [{ name: 'Piebald ox', carry: 70 }],
  storyMounts: [{ name: 'Piebald ox', carry: 70, where: '', owner: 'party', place: null }, { name: 'Bramble', carry: 60, where: 'stabled at Low Ford', owner: 'party', place: 'Low Ford' }],
});

test('the tab shows each mount as a bar under its owner or place, a stabled one folded', () => {
  installFakeDom();
  const el = bagTable({ tree: bagTabTree(model(), { reader: 'Marlow' }), loads: [] }, makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-tree').map(fold => fold.querySelector('.su-fold-title').textContent), ['Marlow', 'Place › Low Ford']);
  const bars = el.querySelectorAll('details.bag-sub');
  assert.deepEqual(bars.map(bar => [bar.querySelector('.bag-sub-title').textContent, bar.querySelector('.bag-tag').textContent, bar.getAttribute('open') !== null]),
    [['Piebald ox', 'mount 0 / 70', true], ['Bramble', 'mount 0 / 60, stabled', false]]);
});

test('a mount\'s age and description stand in its bar in the look of an item\'s, in the tab and the preview; in the text they have an item\'s colours', () => {
  installFakeDom();
  const told = model();
  Object.assign(told.storyMounts[1], { desc: 'one white sock', age: '4 years' });
  const el = bagTable({ tree: bagTabTree(told, { reader: 'Marlow' }), loads: [] }, makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-sub > summary').map(bar => bar.querySelector('.bag-desc')?.textContent ?? null), [null, '4 years · one white sock']);
  const doc = globalThis.document;
  openBagText({ doc, sheetHost: doc.body }, told, { reader: 'Marlow' });
  assert.deepEqual(activeEditWindow().querySelectorAll('.bt-sh .bt-d').map(node => node.textContent), ['4 years · one white sock']);
  const line = doc.createElement('div');
  line.append(...paintLine('[Place > Low Ford > Bramble | 60 | one white sock | age: 4 years]'));
  assert.equal(line.textContent, '[Place › Low Ford › Bramble | 60 | one white sock | age: 4 years]', 'every character keeps its cell');
  assert.deepEqual([line.querySelector('.bt-nt').textContent, line.querySelector('.bt-qt').textContent], ['one white sock', 'age: 4 years']);
  editWindowButton('cancel')?.click();
});

test('the Edit window saves a moved mount alone, and unchanged text sends nothing', async () => {
  installFakeDom();
  const doc = globalThis.document;
  const sent = [];
  const open = () => openBagText({ doc, sheetHost: doc.body }, model(), { reader: 'Marlow', onSave: (payload, mounts) => { sent.push([payload, mounts]); return { ok: true }; } });
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  open();
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, []);
  const win = open();
  const box = activeEditWindow().querySelector('.bt-box');
  box.value = win.text().replace('[Place > Low Ford > Bramble | 60]', '[Equipment > Marlow > Bramble | 60]');
  box.dispatchEvent(new globalThis.Event('input'));
  assert.deepEqual([...activeEditWindow().querySelectorAll('.bt-who')].map(chip => chip.textContent), ['Marlow 0 / 160' + '30 + ox 70 + bramble 60']);
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, [[null, [{ mount: 'Bramble', where: '' }]]]);
});

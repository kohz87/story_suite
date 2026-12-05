// The story's mounts in the Bag tab and its Edit window (made-up animals): bars under whoever has them or their place (a stabled one
// folded), also for an owner or place that holds nothing else; Save sends a moved header as `mounts.edit`, with no Bag edit of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { bagTabTree } from '../../../../ui/select/bag-tree-view.js';
import { makeCtx } from './helpers.js';

const model = () => ({
  items: [], containers: [], places: [], people: [], limits: {}, caps: {}, here: 'Tollhouse', loadLimit: 30, mounts: [{ name: 'Piebald ox', carry: 70 }],
  storyMounts: [{ name: 'Piebald ox', carry: 70, where: '', owner: 'party', place: null }, { name: 'Bramble', carry: 60, where: 'stabled at Low Ford', owner: 'party', place: 'Low Ford' }],
});

test('the tab shows each mount as a bar under its owner or place, a stabled one folded', () => {
  installFakeDom();
  const el = bagTable({ tree: bagTabTree(model(), { reader: 'Marlow' }), loads: [] }, makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-tree').map(fold => fold.querySelector('.su-fold-title').textContent), ['Equipment › Marlow', 'Assets › Low Ford']);
  const bars = el.querySelectorAll('details.bag-sub');
  assert.deepEqual(bars.map(bar => [bar.querySelector('.bag-sub-title').textContent, bar.querySelector('.bag-tag').textContent, bar.getAttribute('open') !== null]),
    [['Piebald ox', 'mount +70', true], ['Bramble', 'mount +60, stabled', false]]);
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
  box.value = win.text().replace('[Assets > Low Ford > Bramble | 60]', '[Equipment > Marlow > Bramble | 60]');
  box.dispatchEvent(new globalThis.Event('input'));
  assert.deepEqual([...activeEditWindow().querySelectorAll('.bt-who')].map(chip => chip.textContent), ['Marlow 0 / 160' + '30 + ox 70 + bramble 60']);
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, [[null, [{ mount: 'Bramble', where: '' }]]]);
});

// The Weight column in the Bag's table and the Edit's preview: a line's total with what one weighs beneath, 0 as "0", nothing for the worn words, a
// keepsake as 1; a bar's room with what the bag weighs itself, red when over; and a weight typed in the Edit: its colour, the preview and the Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { weightCell } from '../../../../ui/tabs/bag/weight-cell.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { bagTabTree } from '../../../../ui/select/bag-tree-view.js';
import { withWorn } from '../../../../ui/select/bag-worn.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { paintLine } from '../../../../ui/tabs/bag/bag-text-paint.js';
import { mockModel } from '../../../modules/inventory/bag-text.helpers.js';
import { makeCtx } from './helpers.js';

test('the cell: a total, one of it beneath only for several that weigh, empty for what has no weight', () => {
  installFakeDom();
  const words = row => weightCell(row).textContent;
  assert.deepEqual([{ qty: 3, weight: 18, each: 6 }, { qty: 1, weight: 6, each: 6 }, { qty: 4, weight: 0, each: 0 }, { qty: 3, weight: 11, each: null }, { qty: '' }].map(words), ['18 6 each', '6', '0', '11', '']);
});

test('the table\'s rows and bars, over their room in red', () => {
  installFakeDom();
  const model = mockModel();
  model.items.find(item => item.stack === 'pack').carrier.carry = 5;
  const tree = withWorn(bagTabTree(model, { reader: 'Rav' }), 'filthy rags', { reader: 'Rav', people: model.people });
  const el = bagTable({ tree, loads: [] }, makeCtx());
  const cell = name => el.querySelectorAll('.bag-row').find(row => row.querySelector('.bag-label').textContent === name).querySelector('.bag-weight').textContent;
  assert.deepEqual(['Oatcake rations', 'Skinning knife', 'Herb satchel', 'Filthy rags'].map(cell), ['4 1 each', '0', '1', '']);
  const pack = el.querySelectorAll('.bag-carrier').find(node => node.querySelector('.bag-sub-title').textContent === 'Leather pack');
  assert.deepEqual(pack.querySelector('summary').querySelectorAll('.bag-tag').map(tag => [tag.textContent, tag.className]), [['bag 7 / 5', 'bag-tag car over'], ['weighs 1', 'bag-tag own']]);
});

test('a weight typed in the Edit shows in the preview and its load, and is what the Save sends', async () => {
  installFakeDom();
  assert.deepEqual(paintLine('Rope | 2 | | weight: 6').map(node => [node.className, node.textContent]).at(-1), ['bt-qt', 'weight: 6']);
  const doc = globalThis.document;
  const sent = [];
  const win = openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav', onSave: payload => { sent.push(payload); return { ok: true }; } });
  win.set(win.text().replace('Oatcake rations | 4 |', 'Oatcake rations | 4 | | weight: 6'));
  const el = activeEditWindow();
  assert.ok(el.querySelectorAll('.bt-rw .bag-weight').some(node => node.textContent === '24 6 each'));
  assert.ok(el.querySelectorAll('.bt-sh small').some(node => node.textContent === 'bag 27 / 10' && node.className === 'bt-car over'));
  assert.equal(el.querySelector('.bt-who').querySelector('b').textContent, '38 / 40');
  editWindowButton('save').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(sent, [{ table: { add: [], edit: [{ stack: 'oat', weight: 6 }], delete: [] } }]);
});

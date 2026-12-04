// The Bag Edit's purse line (H25): the text starts with "Purse: 4 s" in the card's words, coloured; the preview shows the purse at the top
// as the Save leaves it; a changed purse goes in the one inventory.bagEdit with the other changes; a line it cannot read waits Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { paintLine } from '../../../../ui/tabs/bag/bag-text-paint.js';
import { mockModel, MOCK_TEXT } from '../../../modules/inventory/bag-text.helpers.js';

const GSC = { name: 'gold', plural: 'gold', short: 'g', coins: [{ name: 'copper', plural: 'copper', value: 1 }, { name: 'silver', plural: 'silver', value: 10 }, { name: 'gold', plural: 'gold', value: 100 }] };
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const type = (win, text) => {
  const box = activeEditWindow().querySelector('.bt-box');
  box.value = text;
  box.dispatchEvent(new globalThis.Event('input'));
};
const shown = () => activeEditWindow().querySelector('.bt-pv').firstElementChild;

function open(model = { ...mockModel(), purse: 40, currency: GSC }) {
  installFakeDom();
  const doc = globalThis.document;
  const sent = [];
  const win = openBagText({ doc, sheetHost: doc.body }, model, { reader: 'Rav', onSave: payload => { sent.push(payload); return { ok: true }; } });
  return { win, sent };
}

test('the text starts with the purse, the preview shows it first, and the line is coloured', () => {
  const { win } = open();
  assert.equal(win.text(), `Purse: 4 s\n\n${MOCK_TEXT}`);
  assert.equal(activeEditWindow().querySelector('.bt-ln span').textContent, 'Purse: 4 s');
  assert.equal(shown().className, 'bt-purse');
  assert.equal(shown().textContent, 'Purse4 s');
  assert.equal(activeEditWindow().querySelector('.bt-st').textContent, '✓ 14 items · Rav 18 / 40 · Ys 23 / 150 · ready to save');
  installFakeDom();
  assert.deepEqual(paintLine('Purse: 16 g 5 s').map(node => [node.className, node.textContent]), [['bt-rq', 'Purse:'], ['bt-qt', ' 16 g 5 s']]);
  assert.equal(paintLine('Purse | 1 |')[0].className, 'bt-it', 'an item called Purse is an item');
});

test('a changed purse is in the preview and in the one Save with the other changes', async () => {
  const { win, sent } = open();
  type(win, win.text().replace('Purse: 4 s', 'Purse: 6 c 2 g').replace('Spare bowstrings | 3 |', 'Spare bowstrings | 2 |'));
  assert.equal(shown().textContent, 'Purse2 g 6 c');
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, [{ table: { add: [], edit: [{ stack: 'strings', qty: 2 }], delete: [] }, purse: { amount: 206 } }]);
});

test('before the story begins the Save says it is the starting purse', async () => {
  const { win, sent } = open({ ...mockModel(), purse: 0, currency: GSC, starting: true });
  assert.ok(win.text().startsWith('Purse: 0 c\n'));
  type(win, win.text().replace('Purse: 0 c', 'Purse: 70'));
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, [{ purse: { amount: 70, starting: true } }]);
});

test('a purse it cannot read is a line error and Save waits; removing the line sends nothing', async () => {
  const { win, sent } = open();
  type(win, win.text().replace('Purse: 4 s', 'Purse: a lot'));
  assert.ok(activeEditWindow().querySelector('.bt-ln').className.includes('bad'));
  assert.equal(activeEditWindow().querySelector('.bt-err').textContent, 'Line 1: Purse: write it like 2 g 10 s.');
  assert.equal(editWindowButton('save').disabled, true);
  assert.equal(shown().textContent, 'Purse4 s', 'the preview keeps the purse as it is');
  type(win, MOCK_TEXT);
  assert.equal(editWindowButton('save').disabled, false);
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent, []);
});

// An item's details (H26, one editing place): read-only (rarity, armour or shield, condition, note, where) in the shared edit window, whose
// one button, "Edit the Bag", closes it and opens the Bag's Edit; with no Edit, the window only closes. The preview of the Bag's Edit shows
// the same tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton, editWindows } from '../../helpers/edit-window.js';
import { itemDetails } from '../../../../ui/tabs/bag/item-details.js';
import { openItemWindow } from '../../../../ui/tabs/bag/item-window.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { mockModel } from '../../../modules/inventory/bag-text.helpers.js';

const BOW = { stack: 'bow', name: 'Horn-nocked yew bow', qty: 1, desc: 'on the back', rarity: 'uncommon', role: null, where: 'Equipment › Rav' };
const pairs = el => el.querySelectorAll('dt').map((dt, n) => [dt.textContent, el.querySelectorAll('dd')[n].textContent]);

test('the details: the name with its tags, then Rarity, Reads as, Condition, Note and Where; nothing to type in', () => {
  installFakeDom();
  const el = itemDetails(BOW, { cond: 'worn' });
  assert.equal(el.querySelector('.bag-info-name').textContent, 'Horn-nocked yew bowuncommon');
  assert.deepEqual(pairs(el), [['Rarity', 'Uncommon'], ['Condition', 'Worn'], ['Note', 'on the back'], ['Where', 'Equipment › Rav']]);
  assert.equal(el.querySelectorAll('input, select, textarea, button').length, 0);
  const coat = itemDetails({ name: 'Boiled leather armour', qty: 1, desc: '', role: 'armour', where: 'Equipment › Rav' });
  assert.deepEqual(pairs(coat), [['Rarity', 'Common'], ['Reads as', 'Armour: a hit lands one wound step lighter'], ['Note', 'None'], ['Where', 'Equipment › Rav']]);
  assert.match(itemDetails({ name: 'Oak buckler', qty: 1, desc: 'fine', role: 'shield', rarity: 'uncommon' }).textContent, /Shield: turns one hit a fight/);
});

test('the window has one button, Edit the Bag: it closes the details and opens the Bag\'s Edit', () => {
  installFakeDom();
  const doc = globalThis.document;
  let asked = 0;
  openItemWindow({ doc, sheetHost: doc.body, onBagEdit: () => { asked += 1; } }, BOW, { cond: 'good' });
  const win = activeEditWindow();
  assert.equal(win.querySelector('.ew-title').textContent, 'Horn-nocked yew bow');
  const shown = win.querySelectorAll('.ew-foot button').filter(button => !button.hasAttribute('hidden'));
  assert.deepEqual(shown.map(button => button.textContent), ['Edit the Bag']);
  editWindowButton('save').click();
  assert.equal(asked, 1);
  assert.equal(editWindows().length, 0, 'the details are gone');
});

test('with no Bag Edit to open, the window only closes', () => {
  installFakeDom();
  const doc = globalThis.document;
  openItemWindow({ doc, sheetHost: doc.body, onBagEdit: null }, BOW, null);
  const shown = activeEditWindow().querySelectorAll('.ew-foot button').filter(button => !button.hasAttribute('hidden'));
  assert.deepEqual(shown.map(button => button.textContent), ['Close']);
});

test('the Edit\'s preview shows a rarity written in the text and the armour tag of what is worn', () => {
  installFakeDom();
  const doc = globalThis.document;
  const win = openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav' });
  win.set(win.text().replace('Horn-nocked yew bow | 1 |', 'Horn-nocked yew bow (rare) | 1 |\nBoiled leather armour | 1 | scuffed |'));
  const tags = activeEditWindow().querySelectorAll('.bt-pv .bag-gtag').map(tag => tag.textContent);
  assert.deepEqual(tags, ['rare', 'armour']);
});

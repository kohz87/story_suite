// The preview of the Bag's Edit shows a rarity written in the text and the armour tag of what is worn (moved here when the item details went, 3 Dec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow } from '../../helpers/edit-window.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { mockModel } from '../../../modules/inventory/bag-text.helpers.js';

test('the Edit\'s preview shows a rarity written in the text and the armour tag of what is worn', () => {
  installFakeDom();
  const doc = globalThis.document;
  const win = openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav' });
  win.set(win.text().replace('Horn-nocked yew bow | 1 |', 'Horn-nocked yew bow (rare) | 1 |\nBoiled leather armour | 1 | scuffed |'));
  const tags = activeEditWindow().querySelectorAll('.bt-pv .bag-gtag').map(tag => tag.textContent);
  assert.deepEqual(tags, ['rare', 'armour']);
});

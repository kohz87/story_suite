// The "From the opening" row: one line for each skill or thing, in the You tab and the Bag, and none without any.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { startRow } from '../../../ui/sheets/start-row.js';
import { bagTable } from '../../../ui/tabs/bag/bag-table.js';
import { youTab } from '../../../ui/tabs/you/you-tab.js';

const ROWS = [{ name: 'Stillcut', note: 'Adept', desc: 'one cut' }, { name: 'Nails', note: '', desc: '' }];

test('each is a line with its note and words; the You tab and the Bag show it while it is to come', () => {
  installFakeDom();
  assert.deepEqual([startRow([]), startRow(undefined)], [null, null]);
  assert.deepEqual(startRow(ROWS).querySelectorAll('p').map(line => line.textContent), ['Stillcut (Adept): one cut', 'Nails']);
  const you = youTab({ start: ROWS }, {});
  assert.ok(you.querySelector('[data-part="start"]'));
  assert.equal(you.querySelector('.you-note'), null, 'not "No skills yet" beside it');
  assert.ok(youTab({}, {}).querySelector('.you-note'));
  assert.ok(bagTable({ start: ROWS }, {}).querySelector('[data-part="start"]'));
  assert.equal(bagTable({}, {}).querySelector('[data-part="start"]'), null);
});

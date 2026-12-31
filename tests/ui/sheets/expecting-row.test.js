// The With young row: its words, its Edit (only what changed is sent, a refusal stays in the window) and Remove, in the Bag and the You tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { expectingRow, expectingWords } from '../../../ui/sheets/expecting-row.js';
import { bagTable } from '../../../ui/tabs/bag/bag-table.js';
import { youTab } from '../../../ui/tabs/you/you-tab.js';
import { activeEditWindow, editWindowButton } from '../helpers/edit-window.js';

const ROW = { key: 'e:pip', name: 'Pip', type: 'mount', by: 'Asta', kind: 'horse', sinceText: 'CY 612, February 2', dueText: 'CY 613, January 7', along: '4 months along', stage: 'showing', left: 200, foal: true };
const tick = async () => { for (let n = 0; n < 8; n += 1) await new Promise(resolve => setImmediate(resolve)); };
const ctxOf = (answer = { ok: true }) => { const sent = []; return { sent, doc: globalThis.document, command: async (type, payload) => { sent.push([type, payload]); return answer; }, refresh: () => sent.push('refresh') }; };

test('the words: by whom, how far, when due; past its time it says so', () => {
  assert.equal(expectingWords(ROW), 'In foal by Asta · 4 months along · due about CY 613, January 7');
  assert.equal(expectingWords({ ...ROW, foal: false, by: '', stage: 'overdue' }), 'Pregnant · 4 months along · was due CY 613, January 7');
  assert.equal(expectingRow(null), null);
});

test('the Bag lists each mount by name, the You tab one row; neither without one', () => {
  installFakeDom();
  assert.equal(bagTable({ expecting: [ROW] }, ctxOf()).querySelector('[data-part="expecting"]').querySelector('b').textContent, 'Pip');
  assert.equal(bagTable({}, ctxOf()).querySelector('[data-part="expecting"]'), null);
  assert.equal(youTab({ expecting: { ...ROW, type: 'you' } }, ctxOf()).querySelector('[data-part="expecting"]').querySelector('b').textContent, 'With young');
});

test('Edit sends only what changed and keeps a refusal in the window; Remove ends it', async () => {
  installFakeDom();
  const ctx = ctxOf();
  const row = expectingRow(ROW, ctx, { named: true });
  row.querySelector('[data-act="expecting-edit"]').click();
  activeEditWindow().querySelectorAll('input').find(input => input.name === 'due' || input.getAttribute('name') === 'due').value = 'in 2 months';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(ctx.sent, [['scene.expecting', { name: 'Pip', due: 'in 2 months' }], 'refresh']);
  row.querySelector('[data-act="expecting-remove"]').click();
  await tick();
  assert.deepEqual(ctx.sent[2], ['scene.expecting', { name: 'Pip', end: true }]);
  const no = ctxOf({ ok: false, message: 'Not a date.' });
  const refused = expectingRow(ROW, no);
  refused.querySelector('[data-act="expecting-remove"]').click();
  await tick();
  assert.equal(refused.querySelector('.you-msg').textContent, 'Not a date.');
});

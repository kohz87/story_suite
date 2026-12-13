// The Set start window: the shared edit window in the Bag Edit's text style with three lines, the places list by region, Reset, the preview of the
// card's top row and the line Save writes, lines marked with the reason while Save waits, one line on Save, a refusal keeping it open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { openSetStart } from '../../../../ui/tabs/start/start-window.js';
import { startFormTexts } from '../../../../core/start-line.js';
import { SMALL } from '../../../core/start-line.helpers.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const model = () => {
  const { current, pack, era } = startFormTexts('<!-- ~ start 99-1-3 07:00 | place: Ledger Ford -->', SMALL, 'Ledger Ford');
  return { inputs: SMALL, home: { name: 'Ledger Ford', region: 'The March' }, era, texts: { current, pack }, you: 'Rav' };
};
const type = text => {
  const box = activeEditWindow().querySelector('.bt-box');
  box.value = text;
  box.dispatchEvent(new globalThis.Event('input'));
};
const find = selector => activeEditWindow().querySelector(selector);
const click = node => node.dispatchEvent(new globalThis.Event('click'));
const chip = label => [...activeEditWindow().querySelectorAll('.bt-chip')].find(node => node.textContent === label);

function open(answer = { ok: true }) {
  installFakeDom();
  const doc = globalThis.document;
  const sent = [];
  const win = openSetStart({ doc, sheetHost: doc.body }, model(), { onSave: line => { sent.push(line); return answer; } });
  return { win, sent };
}

test('the window opens with the greeting\'s start, in the Bag Edit\'s pieces, with the card\'s top row and the line', () => {
  const { win } = open();
  assert.ok(activeEditWindow().className.includes('bt-win'));
  assert.equal(find('.ew-title').textContent, 'Set start');
  assert.equal(win.text(), 'place: Ledger Ford\ndate: 3 Frost Moon 99\ntime: 07:00');
  assert.deepEqual([...activeEditWindow().querySelectorAll('.bt-seg button')].map(node => node.textContent), ['Text', 'Preview']);
  assert.equal(activeEditWindow().querySelectorAll('.bt-ln').length, 3);
  assert.equal(find('.ss-when').textContent, 'AR 99, Frost Moon 3 · 07:00 am');
  assert.equal(find('.ss-place').textContent, 'Ledger Ford, The March');
  assert.match(find('.ss-line').textContent, /^~ start .*99-01-03 07:00 \| place: Ledger Ford$/);
  assert.equal(find('.bt-st').textContent, 'Ready: place, date, time');
  assert.equal(editWindowButton('save').disabled, false);
});

test('Places… lists the places by region and puts the tapped one on the place line; Reset puts the pack\'s start back', () => {
  const { win } = open();
  const list = find('.ss-places');
  assert.ok(list.hasAttribute('hidden'));
  click(chip('Places…'));
  assert.ok(!list.hasAttribute('hidden'));
  assert.deepEqual([...list.querySelectorAll('.ss-region > b')].map(node => node.textContent), ['The March']);
  click([...list.querySelectorAll('.bt-chip')].find(node => node.textContent === 'South Gate'));
  assert.equal(win.text().split('\n')[0], 'place: South Gate');
  assert.ok(list.hasAttribute('hidden'));
  click(chip('Reset'));
  assert.equal(win.text(), 'place: Ledger Ford\ndate: 10 Thaw 100\ntime: 08:30');
  win.set('time: 10:00');
  click(chip('Places…'));
  click([...find('.ss-places').querySelectorAll('.bt-chip')].find(node => node.textContent === 'North Gate'));
  assert.equal(win.text(), 'place: North Gate\ntime: 10:00', 'a missing place line is put first');
});

test('a line it cannot read turns red with the reason and Save waits until it is fixed', () => {
  const { sent } = open();
  type('place: Legder Ford\ndate: 31 Thaw 99\ntime: 07:00');
  const rows = [...activeEditWindow().querySelectorAll('.bt-ln')];
  assert.deepEqual(rows.map(row => row.className.includes('bad')), [true, true, false]);
  assert.deepEqual([...activeEditWindow().querySelectorAll('.bt-err')].map(node => node.textContent), ['Line 1: no place called "Legder Ford". Did you mean Ledger Ford?', 'Line 2: Thaw has 28 days.']);
  assert.equal(find('.bt-st').textContent, '2 lines need a fix');
  assert.equal(editWindowButton('save').disabled, true);
  type('place: Ledger Ford\ndate: 28 Thaw 99\ntime: 07:00');
  assert.equal(editWindowButton('save').disabled, false);
  assert.deepEqual(sent, []);
});

test('Save sends the one start line and closes; Cancel drops the text', async () => {
  const first = open();
  type('place: South Gate');
  click(editWindowButton('save'));
  await tick();
  assert.deepEqual(first.sent, ['<!-- ~ start Third Age 100-02-10 08:30 | place: South Gate -->']);
  assert.equal(activeEditWindow(), null);
  const second = open();
  type('place: South Gate');
  click(editWindowButton('cancel'));
  assert.deepEqual(second.sent, []);
  assert.equal(activeEditWindow(), null);
});

test('a refusal keeps the window open with the message', async () => {
  open({ ok: false, message: 'The story already has a reply, so its start stays as it is.' });
  click(editWindowButton('save'));
  await tick();
  assert.match(activeEditWindow().textContent, /already has a reply/);
});

test('what the line says of the reader\'s start is shown on the line and kept by Save and Reset, and is no part of the text', async () => {
  installFakeDom();
  const doc = globalThis.document;
  const { current, pack, era, keep } = startFormTexts('<!-- ~ start 99-1-3 07:00 | place: Ledger Ford | age: 35 | always: does not age | money: 0 -->', SMALL, 'Ledger Ford');
  const sent = [];
  const win = openSetStart({ doc, sheetHost: doc.body }, { ...model(), era, keep, texts: { current, pack } }, { onSave: line => { sent.push(line); return { ok: true }; } });
  assert.equal(win.text(), 'place: Ledger Ford\ndate: 3 Frost Moon 99\ntime: 07:00');
  click(chip('Reset'));
  type('place: South Gate\ndate: 1 Thaw 98');
  assert.match(find('.ss-line').textContent, /place: South Gate \| age: 35 \| always: does not age \| money: 0$/);
  click(editWindowButton('save'));
  await tick();
  assert.deepEqual(sent, ['<!-- ~ start Third Age 98-02-01 08:30 | place: South Gate | age: 35 | always: does not age | money: 0 -->']);
});

test('a field of the line that could not be read is named above the text, and Save keeps the others; a good line says nothing', async () => {
  open();
  assert.equal(find('.ss-wrong'), null);
  installFakeDom();
  const doc = globalThis.document;
  const { current, pack, era, keep, wrong } = startFormTexts('<!-- ~ start 99-1-3 07:00 | place: South Gate | always: does not age | money: lots -->', SMALL, 'Ledger Ford');
  const sent = [];
  const win = openSetStart({ doc, sheetHost: doc.body }, { ...model(), era, keep, wrong, texts: { current, pack } }, { onSave: line => { sent.push(line); return { ok: true }; } });
  assert.equal(win.text(), 'place: South Gate\ndate: 3 Frost Moon 99\ntime: 07:00');
  assert.match(find('.ss-wrong').textContent, /^The greeting's start line has a mistake: its money must be a whole number from 0 to \d+\./);
  click(editWindowButton('save'));
  await tick();
  assert.deepEqual(sent, ['<!-- ~ start Third Age 99-01-03 07:00 | place: South Gate | always: does not age -->']);
});

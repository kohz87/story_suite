// The Bag's Edit as text (H20): the shared edit window titled "Edit the Bag" with the help line and Copy / Paste / Undo all, the text with
// line numbers and colours, the preview, the status line, Save waiting on a line it cannot read, one inventory.bagEdit on Save, a refusal
// keeping the window open, Paste asking before it replaces the text, and the window lifted out of the card into the suite's layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';
import { openBagText } from '../../../../ui/tabs/bag/bag-text-window.js';
import { paintLine } from '../../../../ui/tabs/bag/bag-text-paint.js';
import { mockModel, MOCK_TEXT } from '../../../modules/inventory/bag-text.helpers.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const type = (win, text) => {
  const box = activeEditWindow().querySelector('.bt-box');
  box.value = text;
  box.dispatchEvent(new globalThis.Event('input'));
};
const status = () => activeEditWindow().querySelector('.bt-st').textContent;

function open(opts = {}) {
  installFakeDom();
  const doc = globalThis.document;
  const sent = [];
  const win = openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav', onSave: payload => { sent.push(payload); return opts.answer ?? { ok: true }; }, clipboard: opts.clipboard });
  return { win, sent, doc };
}

test('the window: its title, the help line and chips, the numbered text, the preview and the status', () => {
  const { win } = open();
  const el = activeEditWindow();
  assert.ok(el.className.includes('bt-win'));
  assert.equal(el.querySelector('.ew-title').textContent, 'Edit the Bag');
  assert.match(el.querySelector('.bt-how').textContent, /\[Group > Sub\] starts a group · Item \| Qty \| Note is an item · roots: Carried, In <bag>, Equipment > person, Left at > place/);
  assert.deepEqual([...el.querySelectorAll('.bt-chip')].map(chip => chip.textContent), ['Copy', 'Paste', 'Undo all']);
  assert.deepEqual([...el.querySelectorAll('.bt-seg button')].map(chip => chip.textContent), ['Text', 'Preview']);
  assert.equal(win.text(), MOCK_TEXT);
  assert.equal(el.querySelectorAll('.bt-ln').length, MOCK_TEXT.split('\n').length);
  assert.equal(el.querySelector('.bt-ln i').textContent, '1');
  assert.equal(el.querySelectorAll('.bt-grp').length, 6);
  assert.equal(el.querySelector('.bt-gh span').textContent, 'Equipment › Rav');
  assert.equal(status(), '✓ 8 items in 6 groups · ready to save');
  assert.equal(editWindowButton('save').disabled, false);
});

test('a line is coloured part by part, every character kept', () => {
  installFakeDom();
  const text = nodes => nodes.map(node => (typeof node === 'string' ? node : node.textContent)).join('');
  const header = paintLine('[Carried > Gear > Ammunition]');
  assert.equal(text(header), '[Carried › Gear › Ammunition]', '">" is drawn as "›", one cell wide like it');
  assert.deepEqual(header.filter(node => typeof node !== 'string').map(node => node.className), ['bt-br', 'bt-rc', 'bt-sep', 'bt-cat', 'bt-sep', 'bt-cat', 'bt-br']);
  const item = paintLine('Field arrows | 13 | in the quiver');
  assert.deepEqual(item.map(node => node.className), ['bt-it', 'bt-pp', 'bt-qt', 'bt-pp', 'bt-nt']);
  assert.equal(text(item), 'Field arrows | 13 | in the quiver');
  assert.equal(paintLine('[Equipment > Ys]')[1].className, 'bt-rq');
  assert.equal(paintLine('[Left at > Inn]')[1].className, 'bt-rl');
  assert.equal(paintLine('[In Leather pack]')[1].className, 'bt-rb');
  assert.deepEqual(paintLine(''), ['\u00a0']);
});

test('a line it cannot read is marked and said; Save waits until it reads', () => {
  const { win } = open();
  type(win, MOCK_TEXT.replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat, wrapped'));
  const el = activeEditWindow();
  assert.ok(el.querySelectorAll('.bt-ln')[12].className.includes('bad'));
  assert.equal(el.querySelector('.bt-err').textContent, 'Line 13: an item needs a bar after its name, like Fresh boar meat | 1 | wrapped. Save waits until it reads.');
  assert.equal(status(), '1 line to fix');
  assert.equal(editWindowButton('save').disabled, true);
});

test('a new header shows as a new group; Save sends one inventory.bagEdit and closes', async () => {
  const { win, sent } = open();
  type(win, MOCK_TEXT.replace('[Carried > Gear]', '[Carried > Gear > Ammunition]'));
  assert.ok(activeEditWindow().querySelector('.bt-new'));
  assert.equal(status(), '✓ 8 items in 6 groups · 1 new group · ready to save');
  editWindowButton('save').click();
  await tick();
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].table.edit.map(row => row.path), [['Gear', 'Ammunition'], ['Gear', 'Ammunition']]);
  assert.equal(activeEditWindow(), null);
});

test('a refusal keeps the window open with the message; Cancel and an unchanged Save send nothing', async () => {
  const refused = open({ answer: { ok: false, message: 'You already have an item called Rope.' } });
  type(refused.win, MOCK_TEXT.replace('Field arrows | 13 |', 'Field arrows | 12 |'));
  editWindowButton('save').click();
  await tick();
  assert.ok(activeEditWindow());
  assert.equal(activeEditWindow().querySelector('.ew-err').textContent, 'You already have an item called Rope.');
  const plain = open();
  editWindowButton('save').click();
  await tick();
  assert.equal(plain.sent.length, 0);
  assert.equal(activeEditWindow(), null);
});

test('Copy writes the text; Paste asks before it replaces the text; Undo all goes back to the start', async () => {
  let board = '';
  const clipboard = { writeText: async text => { board = text; }, readText: async () => board };
  const { win } = open({ clipboard });
  const chip = label => [...activeEditWindow().querySelectorAll('.bt-chip')].find(node => node.textContent === label);
  chip('Copy').click();
  await tick();
  assert.equal(board, MOCK_TEXT);
  board = '[Carried]\nRope | 2';
  chip('Paste').click();
  await tick();
  assert.equal(win.text(), MOCK_TEXT, 'nothing replaced before the reader says so');
  assert.match(activeEditWindow().querySelector('.bt-ask').textContent, /Paste replaces all the text/);
  chip('Replace').click();
  assert.equal(win.text(), board);
  chip('Undo all').click();
  assert.equal(win.text(), MOCK_TEXT);
});

test('opened from a reply card the window floats in the suite\'s layer, and the layer goes with it', () => {
  installFakeDom();
  const doc = globalThis.document;
  const card = doc.createElement('div');
  const layer = doc.createElement('div');
  doc.body.append(card, layer);
  let done = 0;
  const win = openBagText({ doc, sheetHost: card, lift: () => ({ host: layer, done: () => { done += 1; } }) }, mockModel(), { reader: 'Rav' });
  assert.equal(win.el.parentNode, layer);
  assert.equal(card.childNodes.length, 0);
  win.close();
  assert.equal(done, 1);
});

// The Bag's Edit as text (H20; H22 Bag v4): the shared edit window titled "Edit the Bag" with the help line and Copy / Paste / Undo all, the
// text with line numbers and colours, the preview (load chips, owners with carriers and categories folded in), the status line with each
// person's load, Save waiting on a line it cannot read, one inventory.bagEdit on Save, a refusal keeping the window open, Paste asking before
// it replaces the text, and the window lifted out of the card into the suite's layer.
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
  assert.equal(el.querySelector('.bt-how').textContent, '[Group > Sub] starts a group · Item | Qty | Note is an item · (rare) after a name sets its rarity · | weight: 6 at the end sets what one weighs · roots: Inventory > person (> Equipment: what they wear or wield), Place > place · | 10 on a sub-group makes a bag or mount · | 40 | dapple-grey filly | age: 4 years describes a mount of the story · | base on a place marks it as your base');
  assert.deepEqual([...el.querySelectorAll('.bt-chip')].map(chip => chip.textContent), ['Copy', 'Paste', 'Undo all']);
  assert.deepEqual([...el.querySelectorAll('.bt-seg button')].map(chip => chip.textContent), ['Text', 'Preview']);
  assert.equal(win.text(), MOCK_TEXT);
  assert.equal(el.querySelectorAll('.bt-ln').length, MOCK_TEXT.split('\n').length);
  assert.equal(el.querySelector('.bt-ln i').textContent, '1');
  assert.deepEqual([...el.querySelectorAll('.bt-who')].map(chip => chip.textContent), ['Rav 18 / 4030 + pack 10', 'Ys 23 / 15030 + mare 120']);
  assert.deepEqual([...el.querySelectorAll('.bt-gh > span')].map(node => node.textContent), ['Rav', 'Ys', 'Place › Bluewatch cottage', 'Place › North-Mire stable']);
  assert.deepEqual([...el.querySelectorAll('.bt-sh')].map(node => node.textContent), ['▾Equipment3', '▾Leather packbag 7 / 10weighs 13', '▾Food1', '▾Equipment1', '▾Brown maremount 21 / 120weighs 12', '▸Grey mulemount 1 / 50, stabledweighs 11'], 'a stabled mount starts folded');
  assert.deepEqual([...el.querySelectorAll('.bt-rw')].slice(5, 8).map(node => [node.getAttribute('style'), node.querySelector('.bt-nm').textContent]), [['--lv:1', 'Brass shears and sewing roll'], ['--lv:1', 'Children\'s wool cowls'], ['--lv:2', 'Oatcake rations']]);
  assert.deepEqual([...el.querySelectorAll('.bt-gh small')].map(node => node.textContent), ['base 30', 'not here', 'here']);
  assert.equal(status(), '✓ 14 items · Rav 18 / 40 · Ys 23 / 150 · ready to save');
  assert.equal(editWindowButton('save').disabled, false);
});

test('a line is coloured part by part, every character kept: roots, carriers and their numbers, limits', () => {
  installFakeDom();
  const text = nodes => nodes.map(node => (typeof node === 'string' ? node : node.textContent)).join('');
  const classes = nodes => nodes.filter(node => typeof node !== 'string').map(node => node.className);
  const header = paintLine('[Inventory > Rav > Ammunition]');
  assert.equal(text(header), '[Inventory › Rav › Ammunition]', '">" is drawn as "›", one cell wide like it');
  assert.deepEqual(classes(header), ['bt-br', 'bt-rc', 'bt-sep', 'bt-cat', 'bt-sep', 'bt-cat', 'bt-br']);
  const carrier = paintLine('[Inventory > Ys > Brown mare | 120]');
  assert.equal(text(carrier), '[Inventory › Ys › Brown mare | 120]');
  assert.deepEqual(classes(carrier), ['bt-br', 'bt-rc', 'bt-sep', 'bt-cat', 'bt-sep', 'bt-car', 'bt-pp', 'bt-plus', 'bt-br']);
  assert.deepEqual(classes(paintLine('[Inventory > Ys | 30]')), ['bt-br', 'bt-rc', 'bt-sep', 'bt-cat', 'bt-pp', 'bt-qt', 'bt-br']);
  assert.deepEqual(classes(paintLine('[Equipment > Ys | 30]')), ['bt-br', 'bt-rq', 'bt-sep', 'bt-cat', 'bt-pp', 'bt-qt', 'bt-br'], 'the old root');
  assert.equal(paintLine('[Carried > Gear]')[1].className, 'bt-rc', 'the old root');
  assert.deepEqual(classes(paintLine('[Mounts > Grey mule | 50]')), ['bt-br', 'bt-rx', 'bt-sep', 'bt-cat', 'bt-pp', 'bt-qt', 'bt-br']);
  assert.equal(paintLine('[Place > Inn]')[1].className, 'bt-rl');
  assert.equal(paintLine('[Belongings > Ys]')[1].className, 'bt-rq');
  const item = paintLine('Field arrows | 13 | in the quiver');
  assert.deepEqual(item.map(node => node.className), ['bt-it', 'bt-pp', 'bt-qt', 'bt-pp', 'bt-nt']);
  assert.equal(text(item), 'Field arrows | 13 | in the quiver');
  assert.deepEqual(paintLine(''), ['\u00a0']);
});

test('a line it cannot read is marked and said; Save waits until it reads', () => {
  const { win } = open();
  type(win, MOCK_TEXT.replace('[Place > North-Mire stable > Grey mule | 50]', '[Mounts > Grey mule | 50]'));
  const el = activeEditWindow();
  assert.ok(el.querySelectorAll('.bt-ln')[29].className.includes('bad'));
  assert.equal(el.querySelector('.bt-err').textContent, 'Line 30: roots: Inventory > person (> Equipment: what they wear or wield), Place > place. A mount goes under whoever has it, like [Inventory > Ys > Grey mule | 50].');
  assert.equal(status(), '1 line to fix');
  assert.equal(editWindowButton('save').disabled, true);
});

test('a new header shows as a new group; a person over their limit is red; Save sends one inventory.bagEdit and closes', async () => {
  const { win, sent } = open();
  type(win, MOCK_TEXT.replace('[Inventory > Rav > Leather pack > Food]', '[Inventory > Rav > Leather pack > Food > Dry]').replace('[Inventory > Ys | 30]', '[Inventory > Ys | 1]').replace('[Inventory > Ys > Brown mare | 120]', '[Inventory > Ys > Brown mare | 0]'));
  assert.ok(activeEditWindow().querySelector('.bt-new'));
  assert.equal(activeEditWindow().querySelector('.bt-stl.over').textContent, 'Ys 23 / 1');
  assert.equal(activeEditWindow().querySelectorAll('.bt-who')[1].dataset.level, 'over');
  editWindowButton('save').click();
  await tick();
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], { carriers: { set: [{ stack: 'mare', carry: 0 }] }, table: { add: [], edit: [{ stack: 'oat', path: ['Food', 'Dry'] }], delete: [] }, limits: [{ owner: 'npc_ys', value: 1 }] });
  assert.equal(activeEditWindow(), null);
});

test('a refusal keeps the window open with the message; Cancel and an unchanged Save send nothing', async () => {
  const refused = open({ answer: { ok: false, message: 'You already have an item called Rope.' } });
  type(refused.win, MOCK_TEXT.replace('Spare bowstrings | 3 |', 'Spare bowstrings | 2 |'));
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

test('the Outfit field: filled with the worn words; Save sends the new words, or null when they are unchanged; no field without them', async () => {
  installFakeDom();
  const doc = globalThis.document;
  const calls = [];
  openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav', outfit: 'Worn grey cloak hung by the door', onSave: (payload, mounts, outfit) => { calls.push([payload, mounts, outfit]); return { ok: true }; } });
  const field = activeEditWindow().querySelector('.bt-outfit input');
  assert.equal(field.value, 'Worn grey cloak hung by the door');
  assert.equal(activeEditWindow().querySelector('.bt-outfit .ew-label').textContent, 'Outfit');
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(calls, [], 'nothing changed: nothing sent');
  openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav', outfit: 'Worn grey cloak hung by the door', onSave: (payload, mounts, outfit) => { calls.push([payload, mounts, outfit]); return { ok: true }; } });
  const again = activeEditWindow().querySelector('.bt-outfit input');
  again.value = '  Mended wool shirt, barge-trousers ';
  again.dispatchEvent(new globalThis.Event('input'));
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(calls, [[null, [], 'Mended wool shirt, barge-trousers']]);
  openBagText({ doc, sheetHost: doc.body }, mockModel(), { reader: 'Rav' });
  assert.equal(activeEditWindow().querySelector('.bt-outfit'), null);
});

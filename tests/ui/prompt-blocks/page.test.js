// The Settings › Prompts and card section: the view rows, a format line greyed with no Edit, the changed dot, the stale notice, and the card checklist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { setOverride } from '../../../core/prompt-blocks/overrides.js';
import { promptBlocksView } from '../../../ui/select/prompt-blocks.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { renderPromptBlocksSection } from '../../../ui/settings/prompt-blocks/page.js';
import { addCustomField } from '../../../core/prompt-blocks/card-custom.js';

const wording = { id: 'npc-state.feelings', module: 'npc-state', title: 'How feelings are judged', kind: 'wording', text: 'Built-in rubric.' };
const shape = { id: 'scene.choice.format', module: 'scene', title: 'Choices: the line shape', kind: 'format', text: '? choice Climb the wall' };

function registry() {
  const r = createBlockRegistry();
  r.register(wording);
  r.register(shape);
  return r;
}

function state(over = {}) {
  const calls = [];
  const record = name => (...args) => { calls.push([name, ...args]); };
  return {
    calls,
    error: '',
    save: record('save'), reset: record('reset'), keep: record('keep'),
    notes: {},
    card: { toggle: record('toggle'), move: record('move'), add: record('add'), edit: record('edit'), remove: record('remove') },
    ...over,
  };
}

test('the view groups blocks by module and tells what each sends now', () => {
  const r = registry();
  const global = setOverride({}, wording, 'My rubric.');
  const view = promptBlocksView({ registry: r, global, values: {}, cardSetting: addCustomField(undefined, { name: 'Hunger', keep: 'Hunger.' }).setting });
  assert.deepEqual(view.groups.map(group => group.title), ['Scene', 'NPC State']);
  const [row] = view.groups[1].rows;
  assert.equal(row.text, 'My rubric.');
  assert.equal(row.source, 'global');
  assert.equal(row.overridden, true);
  assert.equal(view.groups[0].rows[0].readOnly, true);
  assert.equal(view.card.length, 9);
  assert.deepEqual(view.card.filter(field => field.own).map(field => field.label), ['Hunger']);
});

test('the section renders every block; a format line has no Edit; an edited one shows the changed dot', () => {
  const doc = installFakeDom();
  const r = registry();
  const global = setOverride({}, wording, 'My rubric.');
  const view = promptBlocksView({ registry: r, global, values: {} });
  const root = renderPromptBlocksSection(view, state());
  doc.body.append(root);
  assert.ok(root.querySelector('[data-key="prompt.npc-state.feelings"]'));
  assert.ok(root.querySelector('.pb-dot'));
  const fixed = root.querySelector('[data-key="prompt.scene.choice.format"]');
  assert.ok(fixed.classList.contains('pb-format'));
  assert.equal(fixed.querySelectorAll('button').length, 0);
  assert.match(root.textContent, /the code reads this/);
});

test('Edit opens the block in the edit window: its text, Save sends it, and Reset is off for a built-in text', async () => {
  const doc = installFakeDom();
  const r = registry();
  const view = promptBlocksView({ registry: r, values: {} });
  const s = state();
  const root = renderPromptBlocksSection(view, s);
  doc.body.append(root);
  assert.equal(root.querySelector('[data-block="npc-state.feelings"] textarea'), null, 'no box in the page: the text is read-only there');
  const edit = [...root.querySelector('[data-block="npc-state.feelings"]').querySelectorAll('button')].find(b => b.textContent === 'Edit');
  edit.click();
  const win = activeEditWindow();
  const box = win.querySelector('textarea');
  assertInEditWindow(box);
  assert.equal(box.value, 'Built-in rubric.');
  box.value = 'Mine.';
  assert.equal(win.querySelector('[data-act="reset"]').disabled, true);
  assert.ok(win.querySelector('input[type="checkbox"]'));
  editWindowButton('save').click();
  assert.deepEqual(s.calls.find(call => call[0] === 'save'), ['save', 'npc-state.feelings', 'global', 'Mine.']);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(activeEditWindow(), null, 'Save worked, so the window closed');
});

test('a failed Save keeps the window open and says why; Cancel sends nothing', async () => {
  const doc = installFakeDom();
  const view = promptBlocksView({ registry: registry(), values: {} });
  const s = state({ save: async () => 'Not saved: too long' });
  const root = renderPromptBlocksSection(view, s);
  doc.body.append(root);
  [...root.querySelector('[data-block="npc-state.feelings"]').querySelectorAll('button')].find(b => b.textContent === 'Edit').click();
  editWindowButton('save').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(activeEditWindow().querySelector('.ew-err').textContent, 'Not saved: too long');
  editWindowButton('cancel').click();
  assert.equal(activeEditWindow(), null);
});

test('a wording block shows the fixed line it is paired with, which is not a row of its own', () => {
  const doc = installFakeDom();
  const r = registry();
  r.register({ id: 'scene.choice.wording', module: 'scene', title: 'Choices: what kind', kind: 'wording', text: '(up to [[max]])', formatId: 'scene.choice.format', values: () => ({ max: 4 }) });
  const view = promptBlocksView({ registry: r, valuesFor: block => block.values?.() ?? {} });
  assert.deepEqual(view.groups.find(group => group.module === 'scene').rows.map(row => row.id), ['scene.choice.wording']);
  const root = renderPromptBlocksSection(view, state());
  doc.body.append(root);
  const box = root.querySelector('[data-block="scene.choice.wording"]');
  assert.match(box.textContent, /Format the code reads \(fixed\)\? choice Climb the wall/);
  [...box.querySelectorAll('button')].find(b => b.textContent === 'Edit').click();
  assert.equal(activeEditWindow().querySelector('textarea').value, '(up to [[max]])', 'the box edits the text as written, tokens and all');
  assert.match(activeEditWindow().textContent, /Format the code reads \(fixed\)\? choice Climb the wall/);
});

test('a stale block shows both texts with Keep mine and Use new', () => {
  const doc = installFakeDom();
  const r = registry();
  const base = promptBlocksView({ registry: r }).groups[1].rows[0];
  const stale = { ...base, text: 'Mine.', raw: 'Mine.', source: 'global', stale: true, overridden: true };
  const view = { groups: [{ module: 'npc-state', title: 'NPC State', rows: [stale] }], card: null };
  const s = state();
  const root = renderPromptBlocksSection(view, s);
  doc.body.append(root);
  const notice = root.querySelector('[data-stale="npc-state.feelings"]');
  assert.ok(notice);
  const labels = [...notice.querySelectorAll('button')].map(b => b.textContent);
  assert.deepEqual(labels, ['Keep mine', 'Use new']);
  assert.match(notice.textContent, /Mine\./);
  assert.match(notice.textContent, /Built-in rubric\./);
  [...notice.querySelectorAll('button')][0].dispatchEvent({ type: 'click', target: null });
  assert.deepEqual(s.calls.find(call => call[0] === 'keep'), ['keep', 'npc-state.feelings', 'global']);
});

test('the play card checklist lists the eight fields and the own fields, a switch reports the new state, and + Add your own field opens the window', async () => {
  const doc = installFakeDom();
  const r = registry();
  const setting = addCustomField(undefined, { name: 'Hunger', keep: 'Hunger.' }).setting;
  const s = state();
  const root = renderPromptBlocksSection(promptBlocksView({ registry: r, values: {}, cardSetting: setting }), s);
  doc.body.append(root);
  const card = root.querySelector('[data-card="play-card"]');
  assert.equal(card.querySelectorAll('.pb-field').length, 9);
  assert.match(card.textContent, /your field/);
  const outfit = card.querySelector('[data-field="outfit"] .pb-ck');
  outfit.dispatchEvent({ type: 'click', target: null });
  assert.deepEqual(s.calls.find(call => call[0] === 'toggle'), ['toggle', 'outfit', true]);
  card.querySelector('[data-act="own-field"]').dispatchEvent({ type: 'click', target: null });
  assertInEditWindow(activeEditWindow().querySelector('input'));
  assert.equal(activeEditWindow().querySelector('.ew-title').textContent, 'Add your own field');
  activeEditWindow().querySelector('input').value = 'Thirst';
  editWindowButton('save').click();
  assert.deepEqual(s.calls.find(call => call[0] === 'add'), ['add', { name: 'Thirst', keep: '' }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(activeEditWindow(), null);
  assert.match(card.textContent, /Add your own field/);
});

test('no class or id in the section starts with ad, ads, banner, sponsor or promo', () => {
  const doc = installFakeDom();
  const root = renderPromptBlocksSection(promptBlocksView({ registry: registry(), values: {}, cardSetting: undefined }), state());
  doc.body.append(root);
  const names = [];
  const walk = node => {
    if (node.className) names.push(...String(node.className).split(/\s+/));
    for (const child of node.childNodes ?? []) walk(child);
  };
  walk(root);
  for (const name of names) assert.doesNotMatch(name, /^(ad|ads|banner|sponsor|promo)/);
});

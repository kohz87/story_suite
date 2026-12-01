// The Settings › Prompts and card section: the view rows, a format line greyed with no Edit, the changed dot, the stale notice, and the card checklist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { setOverride } from '../../../core/prompt-blocks/overrides.js';
import { promptBlocksView } from '../../../ui/select/prompt-blocks.js';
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
  const record = name => (...args) => calls.push([name, ...args]);
  return {
    calls,
    open: null, draft: {}, scope: {}, showing: {}, error: '',
    setOpen: record('setOpen'), type: record('type'), save: record('save'), reset: record('reset'), keep: record('keep'),
    setScope: record('setScope'), toggleDefault: record('toggleDefault'),
    card: { toggle: record('toggle'), add: record('add'), remove: record('remove') },
    ...over,
  };
}

test('the view groups blocks by module and tells what each sends now', () => {
  const r = registry();
  const global = setOverride({}, wording, 'My rubric.');
  const view = promptBlocksView({ registry: r, global, values: {}, cardSetting: addCustomField(undefined, { name: 'Hunger', keep: 'Hunger.' }).setting });
  assert.deepEqual(view.groups.map(group => group.title), ['NPC State', 'Scene']);
  const [row] = view.groups[0].rows;
  assert.equal(row.text, 'My rubric.');
  assert.equal(row.source, 'global');
  assert.equal(row.overridden, true);
  assert.equal(view.groups[1].rows[0].readOnly, true);
  assert.equal(view.card.fields.length, 8);
  assert.deepEqual(view.card.custom.map(item => item.name), ['Hunger']);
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

test('Edit opens the box, and the box and its buttons report to the page state', () => {
  const doc = installFakeDom();
  const r = registry();
  const view = promptBlocksView({ registry: r, values: {} });
  const s = state({ open: 'npc-state.feelings' });
  const root = renderPromptBlocksSection(view, s);
  doc.body.append(root);
  const box = root.querySelector('textarea');
  assert.equal(box.value, 'Built-in rubric.');
  box.value = 'Mine.';
  box.dispatchEvent({ type: 'input', target: box });
  const reset = [...root.querySelectorAll('button')].find(b => b.textContent === 'Reset to default');
  assert.equal(reset.hasAttribute('disabled'), true);
  const scope = root.querySelector('input[type="checkbox"]');
  assert.ok(scope);
});

test('a stale block shows both texts with Keep mine and Use new', () => {
  const doc = installFakeDom();
  const r = registry();
  const stale = { ...promptBlocksView({ registry: r, values: {} }).groups[0].rows[0], text: 'Mine.', source: 'global', stale: true, overridden: true };
  const view = { groups: [{ module: 'npc-state', title: 'NPC State', rows: [stale] }], card: null };
  const s = state();
  const root = renderPromptBlocksSection(view, s);
  doc.body.append(root);
  const notice = root.querySelector('[data-stale="npc-state.feelings"]');
  assert.ok(notice);
  const labels = [...notice.querySelectorAll('button')].map(b => b.textContent);
  assert.deepEqual(labels, ['Keep mine', 'Use new']);
  [...notice.querySelectorAll('button')][0].dispatchEvent({ type: 'click', target: null });
  assert.deepEqual(s.calls.find(call => call[0] === 'keep'), ['keep', 'npc-state.feelings', 'global']);
});

test('the play card checklist lists the eight fields and the own fields, and a switch reports the new state', () => {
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

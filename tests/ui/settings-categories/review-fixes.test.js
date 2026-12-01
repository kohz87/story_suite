// What the U3 reviews found: the Reset buttons by page, the grey-out of Cast and names, a switch flipped from a search hit, the plug-in's slot, and the phone list's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { createPages } from '../../../ui/settings/page.js';
import { createSettingsOverlay } from '../../../ui/settings/overlay.js';
import { renderTrackerCard } from '../../../ui/settings/trackers-list.js';
import { renderRow } from '../../../ui/settings/fields.js';
import { settingsCategories } from '../../../ui/select/settings-nav.js';
import { selectCustomData } from '../../../ui/select/custom-data.js';
import { DIRECTOR_ROWS } from '../../../ui/select/director-rows.js';
import { STORY_KEYS, PULSE_KEYS } from '../../../ui/select/settings-places.js';
import { resetCommand, resetLabel } from '../../../ui/port/resets.js';
import { textRpgModule } from '../../../examples/text-rpg/src/module.js';
import { realSettings } from '../fixtures/real-settings.js';

// Text RPG teaches skill lines of its own, so it loads without the built-in Skills (which takes its place).
const BESIDE_TEXT_RPG = BUILTIN_MODULES.filter(mod => mod.id !== 'skills');

const quiet = { onChange() {}, onAction() {}, go() {}, repaint() {} };
const drawPage = (vm, id) => {
  const category = settingsCategories(vm.sections).find(c => c.id === id);
  const root = globalThis.document.createElement('div');
  for (const node of createPages(vm, quiet).page(category.section, null, category)) root.appendChild(node);
  return root;
};
const resetsOn = root => root.querySelectorAll('button').map(b => b.textContent).filter(words => /^Reset .+ to defaults$/.test(words));

async function withPlugin(t) {
  const warn = console.warn;
  console.warn = () => {};
  let host = null;
  host = await createHost({ core: true, modules: [...BESIDE_TEXT_RPG, textRpgModule({ feature: id => host.sdk.feature(id) })] });
  console.warn = warn;
  t.after(() => host.close());
  const writes = { settings: host.settings, features: host.features };
  const port = createSbPort({ sdk: host.sdk, writes, selectors: buildSelectors(() => null, host.sdk), rpgValues: () => host.sdk.settings('story-block') });
  return { host, port };
}

test('the Text RPG plug-in takes Text RPG’s slot, draws no Reset, and its label cannot reset the built-in RPG', async t => {
  const { host, port } = await withPlugin(t);
  assert.equal((await port.command('settings.set', { key: 'rpg.levelCap', value: 40 })).ok, true);
  host.features.set('text-rpg.on', true);
  const vm = port.view('settings');
  const ids = settingsCategories(vm.sections).map(c => c.id);
  assert.deepEqual(ids.slice(ids.indexOf('world'), ids.indexOf('world') + 3), ['world', 'plugin-text-rpg', 'money']);
  installFakeDom();
  assert.deepEqual(resetsOn(drawPage(vm, 'plugin-text-rpg')), []);
  const answer = await port.command('settings.action', { key: 'settings.reset', value: 'Reset Text RPG to defaults' });
  assert.equal(answer.ok, false);
  assert.equal(host.sdk.settings('story-block').rpgLevelCap, 40);
});

test('the built-in Text RPG page’s Reset sends its own key and restores the defaults', async t => {
  const { host, port } = await withPlugin(t);
  host.features.set('story-block.rpg', true);
  await port.command('settings.set', { key: 'rpg.levelCap', value: 40 });
  installFakeDom();
  const vm = port.view('settings');
  const sent = [];
  const category = settingsCategories(vm.sections).find(c => c.id === 'rpg');
  const root = globalThis.document.createElement('div');
  for (const node of createPages(vm, { ...quiet, onAction: (key, value) => { sent.push([key, value]); } }).page(category.section, null, category)) root.appendChild(node);
  root.querySelectorAll('button').find(b => b.textContent === 'Reset Text RPG to defaults').click();
  assert.deepEqual(sent, [['rpg.reset', 'Reset Text RPG to defaults']]);
  assert.equal((await port.command('settings.action', { key: sent[0][0], value: sent[0][1] })).ok, true);
  assert.equal(host.sdk.settings('story-block').rpgLevelCap, 99);
});

test('Cast and names is greyed out while Story Director is off, and only then', async () => {
  installFakeDom();
  const vm = await realSettings({});
  assert.equal(drawPage(vm, 'cast').querySelectorAll('.offnote').length, 0);
  vm.modules[vm.modules.scope]['story-director'].on = false;
  const off = drawPage(vm, 'cast');
  assert.match(off.querySelector('.offnote').textContent, /is off, so these settings do nothing/);
  assert.equal(off.querySelectorAll('.srow.dis').length, off.querySelectorAll('.srow').length);
});

test('a feature switch flipped from a search hit shows its new value when the search is cleared', async () => {
  installFakeDom();
  const vm = await realSettings({});
  const live = structuredClone(vm);
  const scope = live.modules.scope;
  const def = live.modules.defs.find(d => d.subs.length);
  const sub = def.subs[0];
  const was = live.modules[scope][def.id].subs[sub.key];
  const onChange = (key, value) => { live.modules[scope][def.id].subs[sub.key] = value; live.modules.preset = null; return { ok: true }; };
  const overlay = createSettingsOverlay({ doc: globalThis.document, settings: vm, onChange, onView: name => (name === 'settings' ? structuredClone(live) : null) });
  overlay.open('suite');
  overlay.setQuery(sub.label);
  overlay.el.querySelector(`.spage [data-key="modules.${scope}.${def.id}.${sub.key}"] .sw`).click();
  overlay.setQuery('');
  const shown = overlay.el.querySelectorAll('.spage .sw').find(s => s.getAttribute('data-sub') === `${def.id}:${sub.key}`);
  assert.equal(shown.getAttribute('aria-checked'), String(!was));
  assert.deepEqual(overlay.el.querySelectorAll('.spage .pre').map(b => b.getAttribute('aria-pressed')), ['false', 'false', 'false'], 'the preset shows Custom');
  overlay.destroy();
});

test('an ordinary row changed from a search hit keeps its new value on its own page', async () => {
  installFakeDom();
  const vm = await realSettings({});
  const live = structuredClone(vm);
  const money = () => live.sections.find(s => s.id === 'money');
  const row = money().rows.find(r => r.type === 'num');
  const next = (row.value ?? 0) + 7;
  const onChange = (key, value) => { money().rows.find(r => r.key === key).value = value; return { ok: true }; };
  const overlay = createSettingsOverlay({ doc: globalThis.document, settings: vm, onChange, onView: name => (name === 'settings' ? structuredClone(live) : null) });
  overlay.open('money');
  overlay.setQuery(row.label);
  const box = overlay.el.querySelector(`.spage [data-key="${row.key}"] input`);
  box.value = String(next);
  box.dispatchEvent({ type: 'change' });
  await new Promise(resolve => setTimeout(resolve, 0));
  overlay.setQuery('');
  assert.equal(String(overlay.el.querySelector(`.spage [data-key="${row.key}"] input`).getAttribute('value') ?? overlay.el.querySelector(`.spage [data-key="${row.key}"] input`).value), String(next));
  overlay.destroy();
});

test('the Story and Pulse and checks rows have a reset each, for the pages that draw them', () => {
  for (const [name, keys] of [['Story', STORY_KEYS], ['Pulse and checks', PULSE_KEYS]]) {
    const stored = [];
    const answer = resetCommand('settings.action', { key: 'settings.reset', value: resetLabel(name) }, { settings: { set: (module, field, value) => { stored.push(`${module}.${field}`); return value; } } });
    assert.deepEqual(answer, { ok: true }, name);
    assert.deepEqual(stored, DIRECTOR_ROWS.filter(r => keys.has(r.key)).map(r => `${r.module}.${r.field}`), name);
  }
});

test('the phone list shows each category’s line under its name', async () => {
  installFakeDom();
  const overlay = createSettingsOverlay({ doc: globalThis.document, settings: await realSettings({}) });
  overlay.open();
  const people = overlay.el.querySelector('.phonelist [data-category="people"]');
  assert.equal(people.querySelector('.scd').textContent, 'feelings, pacing, stages, dossiers, refresh, portraits');
  assert.equal(overlay.el.querySelector('.lhead').textContent, 'Settings');
  assert.match(overlay.el.querySelector('.ghome [data-top="settings"]').textContent, /prompts, card, rules/);
  overlay.destroy();
});

test('a tracker in use says in words that it stays on', () => {
  installFakeDom();
  const card = renderTrackerCard(selectCustomData([{ id: 'a', name: 'Standing', on: true, source: 'own' }, { id: 'b', name: 'Debt', on: false, source: 'pack' }], 8));
  assert.deepEqual(card.querySelectorAll('.pklock').map(n => n.textContent), ['In use: stays on in this chat.']);
});

test('a long text row shows Edit text, and the box opens on a tap', () => {
  installFakeDom();
  const row = renderRow({ key: 'people.prompt', type: 'area', label: 'Prompt', value: 'soft light' });
  const box = row.querySelector('textarea');
  assert.equal(box.hidden, true);
  row.querySelector('.edit-text').click();
  assert.equal(box.hidden, false);
  assert.equal(box.value, 'soft light');
});

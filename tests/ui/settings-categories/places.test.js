// No settings row may be lost: every row the old pages had (row-inventory.json, dumped from the real selectors before the categories) and every row the real
// selectors give today has exactly one place: a Settings category, the Story page's rows or the Pulse and checks page's rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { placeOf, STORY_KEYS, PULSE_KEYS, CAST_KEYS } from '../../../ui/select/settings-places.js';
import { settingsCategories, featureSections } from '../../../ui/select/settings-nav.js';
import { SETTINGS_CATEGORIES } from '../../../ui/select/settings-categories.js';
import { createPages } from '../../../ui/settings/page.js';
import { DIRECTOR_ROWS } from '../../../ui/select/director-rows.js';
import { realSettings } from '../fixtures/real-settings.js';

const INVENTORY = JSON.parse(readFileSync(new URL('./row-inventory.json', import.meta.url), 'utf8'));
// Rows removed on purpose (each with its reason).
// The Status strip feature: removed with the reply tabs (lane U1). "Story checks use your stats": the v1 story checks are gone (lane C).
// "Difficulty when none is written": the adept task level took its place (rule mark rankTasks, 20 Dec); older replies still read the stored number.
const REMOVED = new Set(['modules.chat.story-block.story-block.hud', 'rpg.storyChecksUseYourStats', 'modules.chat.story-block.story-block.rpg', 'director.defaultDc']);   // the RPG switch: the RPG is gone

const real = await realSettings({ worldEvents: true });

// Where each key is shown, as [place, key] pairs: the categories' own rows, the suite's feature switches, and the two other pages.
function placed(vm) {
  const out = [];
  for (const category of settingsCategories(vm.sections)) for (const row of category.section.rows ?? []) out.push([category.id, row.key]);
  for (const section of featureSections(vm.modules, 'suite')) for (const row of section.rows) out.push(['suite', row.key]);
  for (const row of vm.story) out.push(['story', row.key]);
  for (const row of vm.pulse) out.push(['pulse', row.key]);
  return out;
}

function placesByKey(vm) {
  const map = new Map();
  for (const [place, key] of placed(vm)) map.set(key, [...(map.get(key) ?? []), place]);
  return map;
}

test('every row of the old settings pages has exactly one place', () => {
  assert.equal(INVENTORY.length, 121, 'the dump holds the rows the design counts, less the removed RPG page');
  const places = placesByKey(real);
  const wrong = INVENTORY.filter(r => !REMOVED.has(r.key) && places.get(r.key)?.length !== 1)
    .map(r => `${r.key} (${r.section}): ${places.get(r.key)?.join('+') ?? 'nowhere'}`);
  assert.deepEqual(wrong, []);
});

test('every row the real selectors give today has exactly one place', () => {
  const places = placesByKey(real);
  const keys = real.sections.flatMap(s => s.rows.map(r => r.key));
  assert.deepEqual(keys.filter(key => places.get(key)?.length !== 1), []);
  assert.deepEqual([...places].filter(([, list]) => list.length !== 1).map(([key]) => key), []);
});

test('every row placed in a Settings category is drawn on its page', () => {
  installFakeDom();
  const pages = createPages(real, { onChange: () => {}, onAction: () => {}, go: () => {}, repaint: () => {} });
  const missing = [];
  for (const category of settingsCategories(real.sections)) {
    const root = globalThis.document.createElement('div');
    for (const node of pages.page(category.section, null, category)) root.appendChild(node);
    const drawn = new Set(root.querySelectorAll('.srow').map(n => n.getAttribute('data-key')));
    for (const row of category.section.rows ?? []) if (!drawn.has(row.key)) missing.push(`${category.id}: ${row.key}`);
  }
  assert.deepEqual(missing, []);
});

test('every Director row the suite can show (a feature may hide one) is on exactly one of Story, Pulse and checks, or Cast and names', () => {
  const keys = DIRECTOR_ROWS.map(r => r.key);
  const sets = [STORY_KEYS, PULSE_KEYS, CAST_KEYS];
  assert.deepEqual(keys.filter(key => sets.filter(set => set.has(key)).length !== 1), []);
  assert.deepEqual(sets.flatMap(set => [...set]).filter(key => !keys.includes(key)), [], 'every listed key names a real row');
});

test('an unknown Director row has no place, so a new one fails the tests above until it is placed', () => {
  assert.equal(placeOf({ key: 'director.note' }, 'director'), 'story');
  assert.equal(placeOf({ key: 'director.pulse' }, 'director'), 'pulse');
  assert.equal(placeOf({ key: 'director.faces' }, 'director'), 'cast');
  assert.equal(placeOf({ key: 'director.brandNew' }, 'director'), null);
  assert.equal(placeOf({ key: 'host.font' }, 'look'), 'look');
  assert.equal(placeOf({ key: 'x' }, 'packs'), null);
  assert.equal(placeOf({ key: 'x' }, 'unknown-section'), null);
});

test('every Settings category of the live host is one of the thirteen', () => {
  const ids = new Set(SETTINGS_CATEGORIES.map(c => c.id));
  const listed = settingsCategories(real.sections).map(c => c.id).filter(id => !id.startsWith('plugin-'));
  assert.deepEqual(listed.filter(id => !ids.has(id)), []);
  assert.deepEqual([...ids].filter(id => !listed.includes(id)), [], 'with the RPG on, all thirteen are listed');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeOf, STORY_KEYS, PULSE_KEYS, CAST_KEYS } from '../../../ui/select/settings-places.js';
import { groupRowsByPlace } from '../../../ui/select/settings-by-place.js';
import { SETTINGS_CATEGORIES } from '../../../ui/select/settings-categories.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const INVENTORY = JSON.parse(readFileSync(new URL('./row-inventory.json', import.meta.url), 'utf8'));
const CATEGORY_IDS = new Set(SETTINGS_CATEGORIES.map(c => c.id));

// The inventory as view-model sections (one section per id, rows in inventory order).
function sectionsOf(rows) {
  const byId = new Map();
  for (const { section, key } of rows) {
    if (!byId.has(section)) byId.set(section, { id: section, rows: [] });
    byId.get(section).rows.push({ key });
  }
  return [...byId.values()];
}

// Every hit of a grouped result, as [place, key] pairs (the place is a category id, 'story', 'pulse' or 'unplaced').
function placesOf(grouped) {
  const out = [];
  for (const [id, hits] of Object.entries(grouped.categories)) for (const hit of hits) out.push([id, hit.row.key]);
  for (const hit of grouped.story) out.push(['story', hit.row.key]);
  for (const hit of grouped.pulse) out.push(['pulse', hit.row.key]);
  for (const hit of grouped.unplaced) out.push(['unplaced', hit.row.key]);
  return out;
}

test('every row of the settings inventory has exactly one place', () => {
  const grouped = groupRowsByPlace(sectionsOf(INVENTORY));
  const placed = placesOf(grouped);
  assert.equal(placed.length, INVENTORY.length, 'each row is in one bucket');
  assert.deepEqual(grouped.unplaced.map(hit => hit.row.key), [], 'no row is left without a place');
  const seen = new Map();
  for (const [, key] of placed) seen.set(key, (seen.get(key) ?? 0) + 1);
  const twice = [...seen].filter(([, n]) => n !== 1).map(([key]) => key);
  assert.deepEqual(twice, [], 'no row is in two places');
});

test('the fixture settings have exactly one place each too', () => {
  const { sections } = buildSettings();
  const grouped = groupRowsByPlace(sections);
  const total = sections.reduce((n, s) => n + (s.rows ?? []).length, 0);
  assert.equal(placesOf(grouped).length, total);
  assert.deepEqual(grouped.unplaced.map(hit => hit.row.key), []);
});

test('Story, Pulse and checks and Cast rows are not in a Settings category', () => {
  const grouped = groupRowsByPlace(sectionsOf(INVENTORY));
  const inSettings = Object.values(grouped.categories).flat().map(hit => hit.row.key);
  for (const key of [...STORY_KEYS, ...PULSE_KEYS]) assert.ok(!inSettings.includes(key), `${key} is not drawn in Settings`);
  assert.ok(grouped.story.every(hit => STORY_KEYS.has(hit.row.key)));
  assert.ok(grouped.pulse.every(hit => PULSE_KEYS.has(hit.row.key)));
  assert.ok(grouped.categories.cast.every(hit => CAST_KEYS.has(hit.row.key)));
});

test('the Director rows are split by key, and an unknown Director row has no place', () => {
  assert.equal(placeOf({ key: 'director.note' }, 'director'), 'story');
  assert.equal(placeOf({ key: 'director.pulse' }, 'director'), 'pulse');
  assert.equal(placeOf({ key: 'director.faces' }, 'director'), 'cast');
  assert.equal(placeOf({ key: 'director.brandNew' }, 'director'), null);
});

test('sections map to their categories, and the Packs section has no Settings place', () => {
  assert.equal(placeOf({ key: 'host.panelStyle' }, 'look'), 'look');
  assert.equal(placeOf({ key: 'host.tailBudget' }, 'tools'), 'budgets');
  assert.equal(placeOf({ key: 'x' }, 'packs'), null);
  assert.equal(placeOf({ key: 'x' }, 'unknown-section'), null);
  assert.equal(placeOf(null, 'look'), 'look');
});

test('every place names a real category or a page', () => {
  const grouped = groupRowsByPlace(sectionsOf(INVENTORY));
  for (const id of Object.keys(grouped.categories)) assert.ok(CATEGORY_IDS.has(id));
  assert.equal(Object.keys(grouped.categories).length, SETTINGS_CATEGORIES.length);
});

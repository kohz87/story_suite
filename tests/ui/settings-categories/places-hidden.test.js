// The rows a feature hides on a plain host (the Inner chatter rows, You and your start with a format 4 pack, the Text RPG plug-in's page) have exactly one place too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { CORE_FEATURE } from '../../../core/features.js';
import { selectSettings } from '../../../ui/select/settings.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { settingsCategories } from '../../../ui/select/settings-nav.js';
import { textRpgModule } from '../../../examples/text-rpg/src/module.js';

// Text RPG teaches skill lines of its own, so it loads without the built-in Skills (which takes its place).
const BESIDE_TEXT_RPG = BUILTIN_MODULES.filter(mod => mod.id !== 'skills');

function placesOf(vm) {
  const map = new Map();
  const add = (place, rows) => { for (const row of rows) map.set(row.key, [...(map.get(row.key) ?? []), place]); };
  for (const category of settingsCategories(vm.sections)) add(category.id, category.section.rows ?? []);
  add('story', vm.story);
  add('pulse', vm.pulse);
  return map;
}

async function viewWith(t, features) {
  const warn = console.warn;
  console.warn = () => {};
  let host = null;
  host = await createHost({ core: true, modules: [...BESIDE_TEXT_RPG, textRpgModule({ feature: id => host.sdk.feature(id) })] });
  console.warn = warn;
  t.after(() => host.close());
  for (const id of features) host.features.set(id, true);
  return buildSelectors(() => null, host.sdk).settings();
}

const onePlaceEach = (vm, places) => assert.deepEqual(vm.sections.flatMap(s => s.rows).filter(row => places.get(row.key)?.length !== 1).map(row => row.key), []);

test('with Inner chatter and the Text RPG plug-in on, every row has exactly one place', async t => {
  const vm = await viewWith(t, [CORE_FEATURE.chatter, 'text-rpg.on']);
  const places = placesOf(vm);
  onePlaceEach(vm, places);
  assert.deepEqual(['extras.sendBack', 'extras.chatterLines'].map(key => places.get(key)), [['extras'], ['extras']]);
  const own = vm.sections.find(s => s.id === 'plugin-text-rpg').rows;
  assert.ok(own.length >= 7);
  assert.deepEqual([...new Set(own.flatMap(row => places.get(row.key)))], ['plugin-text-rpg']);
});

test('with a format 4 pack installed, the You and your start rows are on What the suite tracks', () => {
  const vm = selectSettings({ features: [], packsAnswers: { list: [{ id: 'w', name: 'World', version: '1', kind: 'world', enabled: true }], setup: [] } });
  const places = placesOf(vm);
  onePlaceEach(vm, places);
  assert.deepEqual(['packs.you.rankLabel', 'packs.start.money', 'packs.start.items'].map(key => places.get(key)), [['suite'], ['suite'], ['suite']]);
});

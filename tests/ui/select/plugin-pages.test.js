// A plug-in module's settings page: one Rules section per plug-in whose feature is on, with a row for each schema field; built-in modules give none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPluginPages, pluginPageId, pluginKey, isBuiltInModule } from '../../../ui/select/plugin-pages.js';

const MODULE = {
  id: 'made-up', name: 'Made Up', icon: 'fa-star',
  settingsPage: { section: 'Made Up', schema: { tone: { type: 'choice', label: 'Made Up: Tone', options: ['calm', 'wild'] }, strict: { type: 'bool', label: 'Strict' }, extra: { type: 'int', label: 'Extra', feature: 'made-up.extra' } }, defaults: { tone: 'calm', strict: false, extra: 3 } },
};
const features = on => [{ id: 'made-up.on', moduleId: 'made-up', on }, { id: 'made-up.extra', moduleId: 'made-up', on: false }];

test('a plug-in whose feature is on gets a Rules page of its schema rows, with its stored values; a field whose own feature is off is left out', () => {
  const [page] = selectPluginPages([MODULE], features(true), { 'made-up': { tone: 'wild', strict: true } });
  assert.equal(page.id, pluginPageId('made-up'));
  assert.equal(page.name, 'Made Up');
  assert.deepEqual(page.rows.map(row => row.key), [pluginKey('made-up', 'tone'), pluginKey('made-up', 'strict')]);
  assert.deepEqual(page.rows.map(row => row.value), ['wild', true]);
  assert.equal(page.rows[0].label, 'Tone', 'the section prefix is dropped');
});

test('no page while the plug-in is off, and none for a built-in module', () => {
  assert.deepEqual(selectPluginPages([MODULE], features(false), {}), []);
  assert.equal(isBuiltInModule('story-block'), true);
  assert.deepEqual(selectPluginPages([{ ...MODULE, id: 'story-block' }], [{ id: 'x', moduleId: 'story-block', on: true }], {}), []);
});

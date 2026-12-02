// Settings › Look after the panel is always dark: font, text size and the send note stay; Panel style and Glass strength are gone, and their stored values change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectSettings } from '../../../ui/select/settings.js';
import { HOST_SETTINGS_DEFAULTS, HOST_SETTINGS_SCHEMA } from '../../../core/sdk/constants-parts/host-settings.js';

const answersWith = host => ({ host: { ...HOST_SETTINGS_DEFAULTS, ...host }, schema: HOST_SETTINGS_SCHEMA, defaults: HOST_SETTINGS_DEFAULTS });
const lookOf = vm => vm.sections.find(section => section.id === 'look');

test('Look draws font, text size and the send note; no panel style and no Glass strength row', () => {
  const rows = lookOf(selectSettings(answersWith({}))).rows.map(row => row.key);
  assert.deepEqual(rows, ['host.font', 'host.textSize', 'host.sendPending']);
});

test('the two settings are no longer offered by the host schema', () => {
  assert.equal(Object.hasOwn(HOST_SETTINGS_SCHEMA, 'panelStyle'), false);
  assert.equal(Object.hasOwn(HOST_SETTINGS_SCHEMA, 'glassStrength'), false);
});

test('stored panel style and Glass strength values change nothing in the settings view-model', () => {
  const clean = selectSettings(answersWith({}));
  const stored = selectSettings(answersWith({ panelStyle: 'sillytavern', glassStrength: 90 }));
  assert.deepEqual(stored, clean);
});

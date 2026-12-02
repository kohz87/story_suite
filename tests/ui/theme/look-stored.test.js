// Values stored for the removed Panel style and Glass strength settings are harmless: they change nothing, and the dark glass draws as it always did at the default.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookOf, lookTheme } from '../../../ui/theme/look.js';

const STORED = { panelStyle: 'sillytavern', glassStrength: 90 };
const ST = { '--SmartThemeBodyColor': '#dcdcd2', '--SmartThemeBlurTintColor': 'rgba(23,23,23,1)' };
const reader = name => ST[name] ?? '';

// The tokens the glass strength used to move, as the default look drew them before the two settings went (recorded from ui/theme/look.js).
const DARK_GLASS = {
  '--su-panel': 'rgba(28,30,44,.72)', '--su-panel2': 'rgba(36,38,56,.9)', '--su-line': 'rgba(255,255,255,.08)', '--su-tint': 'rgba(255,255,255,.1)',
  '--su-scrim': 'rgba(6,8,16,.45)', '--su-scrim-strong': 'rgba(6,8,16,.6)', '--su-scrim-place': 'rgba(8,10,18,.5)', '--su-scrim-desk': 'rgba(6,8,16,.58)',
  '--su-blur': '16px', '--su-blur-strong': '28px', '--su-blur-soft': '6px', '--su-blur-desk': '3px', '--su-shadow': '0 10px 30px rgba(0,0,0,.4)',
  '--su-font': '"Nunito",system-ui,sans-serif',
};

test('lookOf reads nothing of a stored panel style or Glass strength', () => {
  assert.deepEqual(lookOf(STORED), lookOf({}));
  assert.deepEqual(lookOf({ ...STORED, font: 'theme', textSize: '120' }), { font: 'theme', textSize: '120' });
});

test('lookTheme with those stored values equals the default, dark or light, and draws the recorded dark glass', () => {
  for (const scheme of ['dark', 'light']) assert.deepEqual(lookTheme(lookOf(STORED), reader, { scheme }), lookTheme(lookOf({}), reader, { scheme }));
  const { tokens } = lookTheme(lookOf(STORED), reader, { scheme: 'dark' });
  for (const [name, value] of Object.entries(DARK_GLASS)) assert.equal(tokens[name], value, name);
});

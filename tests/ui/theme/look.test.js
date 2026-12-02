// Settings › Look → the new view's theme (ui/theme/look.js): the defaults draw the mock's dark glass exactly; font and text size move their own token.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookOf, lookTheme, TEXT_ZOOM } from '../../../ui/theme/look.js';
import { GLASS_DARK, GLASS_LIGHT } from '../../../ui/theme/tokens.js';
import { checkSkin } from '../../../ui/theme/apply.js';

const DARK_ST = { '--SmartThemeBodyColor': '#dcdcd2', '--SmartThemeBlurTintColor': 'rgba(23,23,23,1)', '--SmartThemeBorderColor': 'rgba(0,0,0,0.5)', '--mainFontFamily': '"Noto Sans", sans-serif' };
const LIGHT_ST = { '--SmartThemeBodyColor': '#222222', '--SmartThemeBlurTintColor': 'rgba(245,245,245,1)' };
const reader = vars => name => vars[name] ?? '';

test('lookOf: the defaults for nothing stored; unknown values are the defaults', () => {
  assert.deepEqual(lookOf(null), { font: 'nunito', textSize: '100' });
  assert.deepEqual(lookOf({ font: 'nunito', textSize: '100', sendPending: true }), lookOf({}));
  assert.equal(lookOf({ font: 'theme' }).font, 'theme');
  assert.equal(lookOf({ font: 'comic' }).font, 'nunito');
  assert.equal(lookOf({ textSize: '120' }).textSize, '120');
  assert.equal(lookOf({ textSize: 130 }).textSize, '100');
});

test('the defaults are the mock: the glass dark or light (from SillyTavern\'s theme, unless forced), untouched, and no zoom', () => {
  assert.deepEqual(lookTheme(lookOf({}), reader(DARK_ST)), { tokens: { ...GLASS_DARK }, scheme: 'dark', zoom: null });
  assert.deepEqual(lookTheme(lookOf({}), reader(LIGHT_ST)), { tokens: { ...GLASS_LIGHT }, scheme: 'light', zoom: null });
  assert.deepEqual(lookTheme(lookOf({}), reader(LIGHT_ST), { scheme: 'dark' }), { tokens: { ...GLASS_DARK }, scheme: 'dark', zoom: null });
});

test('Font: Nunito, or the theme\'s font (SillyTavern\'s --mainFontFamily)', () => {
  assert.equal(lookTheme(lookOf({}), reader(DARK_ST)).tokens['--su-font'], GLASS_DARK['--su-font']);
  assert.equal(lookTheme(lookOf({ font: 'theme' }), reader(DARK_ST)).tokens['--su-font'], 'var(--mainFontFamily, system-ui, sans-serif)');
});

test('Text size: 110% and 120% zoom the root; Normal adds nothing', () => {
  assert.deepEqual(TEXT_ZOOM, { 100: null, 110: 1.1, 120: 1.2 });
  assert.equal(lookTheme(lookOf({ textSize: '110' }), reader(DARK_ST)).zoom, 1.1);
  assert.equal(lookTheme(lookOf({ textSize: '120' }), reader(DARK_ST)).zoom, 1.2);
});

test('every look\'s tokens pass the skin check (applyTheme writes them all)', () => {
  for (const font of ['nunito', 'theme']) for (const vars of [DARK_ST, LIGHT_ST, {}]) {
    const { errors } = checkSkin(lookTheme(lookOf({ font }), reader(vars)).tokens);
    assert.deepEqual(errors, [], font);
  }
});

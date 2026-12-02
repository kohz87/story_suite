import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const css = read('ui/css/edit-window.css');
const sources = ['ui/kit/edit-window.js', 'ui/kit/edit-window-frame.js', 'ui/kit/edit-field.js'].map(read).join('\n');

test('every class the edit window draws has a rule in its stylesheet', () => {
  const used = new Set([...sources.matchAll(/\b(ew-[a-z]+(?:-[a-z]+)*)\b/gu)].map(match => match[1]));
  assert.ok(used.size >= 15, `found ${used.size} classes`);
  for (const name of used) assert.match(css, new RegExp(`\\.${name}\\b`, 'u'), `no rule for .${name}`);
});

test('no class or id in the edit window starts with ad, ads, banner, sponsor or promo', () => {
  // (the class names: the selectors in the stylesheet, and the class and id strings the code draws)
  const selectors = [...css.matchAll(/\.([A-Za-z][\w-]*)/gu)].map(match => match[1]);
  const drawn = [...sources.matchAll(/(?:class|id)\s*:\s*'([^']*)'/gu)].flatMap(match => match[1].split(/\s+/u));
  const bad = [...selectors, ...drawn].filter(name => /^(ad|ads|banner|sponsor|promo)/u.test(name));
  assert.deepEqual(bad, []);
});

test('the body scrolls without a scrollbar, and the footer is the bottom row of the frame', () => {
  assert.match(css, /\.su-root \.ew-body \{ overflow-y: auto;/u);
  assert.match(css, /\.su-root \.ew-ov \*::-webkit-scrollbar \{ display: none;/u);
  assert.match(css, /\.su-root \.ew-frame \{[^}]*grid-template-rows: auto minmax\(0, 1fr\) auto;/u);
});

test('the window takes the game screen dark tokens, so it reads dark without the game screen around it', () => {
  assert.match(css, /\.su-root \.ew-ov \{\s*--g-panel: #16171d;/u);
  assert.match(css, /\.su-root \.ew-ov \{[^}]*--g-accent: #8f7bff;/u);
});

test('the phone is the full screen; the desktop frame is near full screen inside the suite root', () => {
  assert.match(css, /@container su-root \(max-width: 719px\)/u);
  assert.match(css, /@container su-root \(min-width: 720px\) \{\s*\.su-root \.ew-frame \{ inset: 14px;/u);
});

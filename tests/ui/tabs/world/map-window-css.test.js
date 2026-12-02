import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../../../ui/css/map-window.css', import.meta.url), 'utf8');

test('the window takes the game screen frame and drops its side column; the expand button is hidden inside it', () => {
  assert.match(css, /\.gframe\.map-window\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.gframe\.map-window \[data-act="expand"\]\s*\{\s*display:\s*none;?\s*\}/);
});

test('on the desktop width the map and the Route box stand side by side; the phone stacks them', () => {
  assert.match(css, /@container su-root \(min-width:\s*720px\)\s*\{/);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*300px/);
  assert.match(css, /\.world-route-slot:empty/);
});

test('the map box loses its tab-only border and radius, and this sheet paints no colour on the map frame', () => {
  assert.match(css, /\.gframe\.map-window \.mapbox\s*\{[^}]*border:\s*0/);
  assert.doesNotMatch(css, /\.world-map\s*\{[^}]*background/);
});

test('no class in the stylesheet starts with ad, banner, sponsor or promo', () => {
  assert.deepEqual(css.match(/\.(ad|banner|sponsor|promo)[\w-]*/g) ?? [], []);
});

// SOAK2UI cosmetic fixes that are CSS only (10, 11, 12, 16, 17): each rule must stay in the sheet it was fixed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = name => readFileSync(new URL(`../../../ui/css/${name}.css`, import.meta.url), 'utf8');

test('12: the sticky tab strip sticks at the scroller edge, past its padding', () => {
  assert.match(css('shell'), /\.su-strip \{\s*display: flex;\s*top: -12px;/u);
});

test('16: dark labels on bright fills take no text shadow', () => {
  assert.match(css('kit'), /\.su-root \.ps-b,\s*\.su-root \.pts,\s*\.su-root \.chip2,\s*\.su-root \.chip2 \* \{\s*text-shadow: none;/u);
  // the slow pace chip is warn text on a warn tint, not warn on warn-t (the same colour in dark: SOAK2UI 16's unreadable "20 km/day", FIXBATCH3)
  assert.match(css('kit'), /\.su-root \.chip2\.slow \{[^}]*color: var\(--su-warn-t\);\s*background: color-mix\(in srgb, var\(--su-warn\) 16%, transparent\);/u);
});

test('17: a pinned tracker label stays on one line', () => {
  assert.match(css('now'), /\.fld>span:first-child\{white-space:nowrap;/u);
});

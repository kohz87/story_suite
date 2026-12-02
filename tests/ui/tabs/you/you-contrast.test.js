// H16: the You tab's rank word and the empty meter track must be readable on the dark panel. Reads the colours from ui/css/you-tab.css (no browser):
// the rank word is text (WCAG AA, 4.5:1 at 13px, since it is not large text); the empty track is a non-text graphic (WCAG 1.4.11, 3:1).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColour, contrastRatio } from '../../../../ui/theme/contrast.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CSS = fs.readFileSync(path.join(ROOT, 'ui/css/you-tab.css'), 'utf8');

// The body of a rule that starts with the exact selector (the first one the file has).
function ruleBody(selector) {
  const start = CSS.indexOf(`${selector}{`);
  assert.ok(start >= 0, `the stylesheet has a ${selector} rule`);
  return CSS.slice(start + selector.length + 1, CSS.indexOf('}', start));
}

function declared(body, property) {
  const match = new RegExp(`(?:^|[;{\\s])${property}:([^;]+)`).exec(body);
  assert.ok(match, `the rule sets ${property}`);
  return match[1].trim();
}

// The dark panel the tab sits on (its own background rule, the one that is not embedded).
const PANEL = parseColour(declared(ruleBody('.su-root:not(.su-embed) :is(.you-tab,.you-edit-sheet)'), 'background'));
const RANK = parseColour(declared(ruleBody('.you-rk'), 'color'));
const TRACK = parseColour(declared(ruleBody('.you-meter'), 'border').split(' ').pop());

test('the panel colour and the two colours under test parse', () => {
  assert.ok(PANEL && RANK && TRACK);
  assert.equal(PANEL[3], 1);
});

test('the rank word (Novice, Expert…) reads at WCAG AA on the dark panel: at least 4.5:1', () => {
  const ratio = contrastRatio(RANK, PANEL);
  assert.ok(ratio >= 4.5, `rank colour contrast ${ratio.toFixed(2)}:1, needs 4.5:1`);
});

test('the empty meter track outline is visible on the dark panel: at least 3:1 (non-text contrast)', () => {
  const ratio = contrastRatio(TRACK, PANEL);
  assert.ok(ratio >= 3, `track colour contrast ${ratio.toFixed(2)}:1, needs 3:1`);
});

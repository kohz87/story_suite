import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './mount.js';

test('Look shows its three rows in one Skin card, the Panel background card and one Reset; no panel style, no Glass strength, no module block', () => {
  const { page } = mountSettings();
  const el = page('look');
  assert.equal(el.querySelectorAll('.sgrp').length, 2);
  assert.equal(el.querySelectorAll('.srow').length, 4);
  assert.equal(el.querySelector('.mod'), null);
  assert.equal(el.querySelector('.fine'), null);
  assert.equal(el.querySelector('[data-key="host.panelStyle"]'), null);
  assert.equal(el.querySelector('[data-key="host.glassStrength"]'), null);
  assert.equal(el.querySelectorAll('.btn2').filter(b => b.textContent === 'Reset Look to defaults').length, 1);
});

test('a text size choice goes through onChange with its key', () => {
  const { page, calls } = mountSettings();
  page('look').querySelector('.sseg2 button[data-value="110%"]').click();
  assert.deepEqual(calls.at(-1), ['c', 'host.textSize', '110%']);
});

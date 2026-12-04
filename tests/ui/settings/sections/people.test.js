import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './mount.js';

test('People shows its rows and the roster, with one Reset and no module block', () => {
  const { page, sec } = mountSettings();
  const el = page('people');
  assert.equal(el.querySelector('.mod'), null, 'the switches are under What the suite tracks');
  assert.equal(el.querySelectorAll('.sgrp .srow').filter(row => !row.closest('[data-card="roster"]')).length, sec('people').rows.length);
  assert.equal(el.querySelectorAll('.sgrp').at(-1).dataset.card, 'roster', 'the roster is the last group');
  assert.equal(el.querySelectorAll('.btn2').filter(b => /^Reset .* to defaults$/.test(b.textContent)).length, 1);
});

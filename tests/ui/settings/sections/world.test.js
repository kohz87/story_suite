import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './mount.js';

test('World shows only its own rows in boxes, with one Reset and no module block', () => {
  const { page, sec } = mountSettings();
  const el = page('world');
  assert.equal(el.querySelector('.mod'), null, 'the switches are under What the suite tracks');
  assert.equal(el.querySelectorAll('.sgrp .srow').length, sec('world').rows.length);
  assert.equal(el.querySelectorAll('.btn2').filter(b => /^Reset .* to defaults$/.test(b.textContent)).length, 1);
});

test('World with its module switched off greys every row and says where the switch is', () => {
  const modules = structuredClone(mountSettings().settings.modules);
  modules[modules.scope].world.on = false;
  const el = mountSettings({ modules }).page('world');
  assert.ok(el.querySelectorAll('.sgrp .srow').every(row => row.className.includes('dis')));
  assert.match(el.querySelector('.offnote').textContent, /under What the suite tracks/);
});

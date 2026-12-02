import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { buildSettings } from '../../../../ui/fixtures/settings.js';
import { renderSettingsSection } from '../../../../ui/settings/sections/index.js';
import { createSettingsOverlay } from '../../../helpers/settings-shell.js';
import { settingsCategories } from '../../../../ui/select/settings-nav.js';

test('sections with their own notes have a renderer; Bag and gear, Models, Budgets, Help, Add-ons, Prompts, Director and unknown ids give null (the default body)', () => {
  const doc = installFakeDom();
  const settings = buildSettings();
  const ctx = { doc, settings };
  for (const s of settings.sections) {
    const out = renderSettingsSection(s, ctx);
    const hooked = ['models', 'budgets', 'help', 'addons', 'prompts', 'director', 'bag'].includes(s.id);
    if (hooked) assert.equal(out, null, s.id); else assert.ok(Array.isArray(out), s.id);
  }
  assert.equal(renderSettingsSection({ id: 'zzz' }, ctx), null);
  assert.equal(renderSettingsSection(undefined, ctx), null);
});

test('the overlay renders every category through the hook, with What the suite tracks first', () => {
  const doc = installFakeDom();
  const settings = buildSettings();
  const ov = createSettingsOverlay({ doc, settings, renderSection: renderSettingsSection });
  ov.open();
  assert.equal(ov.el.querySelectorAll('.spage .mod').length, 4);
  assert.equal(ov.el.querySelectorAll('.spage .pre').length, 3);
  const categories = settingsCategories(settings.sections);
  for (const category of categories) {
    assert.equal(ov.show(category.id), true, category.id);
    assert.equal(ov.el.querySelector('.spage h2').textContent, category.id === 'prompts' ? `Settings › ${category.name}` : category.name);
    assert.equal(ov.el.querySelectorAll('.spage h2').length, 1, category.id);
  }
  ov.show('addons');
  assert.equal(ov.el.querySelectorAll('.spage .srow').filter(row => !row.closest('[data-card="developer"]')).length, settings.sections.find(s => s.id === 'addons').rows.length);
});

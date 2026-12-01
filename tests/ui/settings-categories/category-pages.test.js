import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { h } from '../../../ui/kit/dom.js';
import { SETTINGS_CATEGORIES, categoryById } from '../../../ui/select/settings-categories.js';
import { renderCategoryNav } from '../../../ui/settings/category-nav.js';
import { renderCategoryPage } from '../../../ui/settings/category-page.js';

const row = (key, group, label) => ({ key, group, label, type: 'sw', value: true, default: true, options: null, unit: null, tags: [], wide: false, hint: null });

test('the category list has the thirteen categories in order, each with a name and a line', () => {
  assert.deepEqual(SETTINGS_CATEGORIES.map(c => c.name), [
    'Prompts and card', 'What the suite tracks', 'People', 'Cast and names', 'World and time', 'Text RPG', 'Money',
    'Chat extras', 'Connections and calls', 'Budgets', 'Look', 'Add-ons', 'Help',
  ]);
  assert.ok(SETTINGS_CATEGORIES.every(c => c.desc));
  assert.equal(categoryById('money').name, 'Money');
  assert.equal(categoryById('nope'), null);
});

test('the nav has one button per category, marks the open one and reports a pick', () => {
  installFakeDom();
  let picked = null;
  const nav = renderCategoryNav(SETTINGS_CATEGORIES, { current: 'money', onPick: id => { picked = id; } });
  assert.equal(nav.querySelectorAll('button').length, SETTINGS_CATEGORIES.length);
  assert.equal(nav.querySelector('[data-category="money"]').getAttribute('aria-current'), 'true');
  assert.equal(nav.querySelector('[data-category="look"]').getAttribute('aria-current'), 'false');
  nav.querySelector('[data-category="look"]').click();
  assert.equal(picked, 'look');
});

test('a category page has the name, the count, ‹ Settings, its content and what follows it', () => {
  installFakeDom();
  let backs = 0;
  const page = renderCategoryPage({ id: 'money', name: 'Money', count: 6 }, { back: () => { backs += 1; } }, [h('div', { class: 'extra-card' }, 'Your card')], [h('button', { class: 'reset' }, 'Reset')]);
  assert.equal(page.getAttribute('class'), 'setw2');
  assert.equal(page.querySelector('h2').textContent, 'Money');
  assert.equal(page.querySelector('.cnt').textContent, '6 settings');
  assert.ok(page.querySelector('.gcols .extra-card'));
  assert.ok(page.querySelector('.reset'));
  page.querySelector('.back').click();
  assert.equal(backs, 1);
});

test('an empty category says so, and no back button is drawn without a way back', () => {
  installFakeDom();
  const empty = renderCategoryPage({ id: 'help', name: 'Help' }, {});
  assert.ok(empty.textContent.includes('Nothing to set here yet.'));
  assert.equal(empty.querySelector('.back'), null);
  assert.equal(empty.querySelector('.cnt'), null);
});

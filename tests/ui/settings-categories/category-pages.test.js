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
  assert.ok(SETTINGS_CATEGORIES.every(c => c.desc && c.icon));
  assert.equal(categoryById('money').name, 'Money');
  assert.equal(categoryById('nope'), null);
});

test('the nav marks the open category, shows counts and goes back to Settings', () => {
  installFakeDom();
  let picked = null;
  let backs = 0;
  const nav = renderCategoryNav(SETTINGS_CATEGORIES, { counts: { money: 6 }, current: 'money', onPick: id => { picked = id; }, onBack: () => { backs += 1; } });
  const buttons = nav.querySelectorAll('button');
  assert.equal(buttons.length, SETTINGS_CATEGORIES.length + 1, 'the back row and one row per category');
  assert.equal(buttons[0].textContent, '‹ Settings');
  const money = nav.querySelector('[data-category="money"]');
  assert.equal(money.getAttribute('aria-current'), 'true');
  assert.ok(money.textContent.includes('6 settings'));
  assert.ok(nav.querySelector('[data-category="look"]').textContent.includes('0 settings'));
  money.click();
  assert.equal(picked, 'money');
  buttons[0].click();
  assert.equal(backs, 1);
});

test('a category page draws its own rows in boxes by sub-group, and a back button', () => {
  installFakeDom();
  let backs = 0;
  const money = categoryById('money');
  const rows = [row('money.coins', 'Coins', 'Coins'), row('money.show', 'Coins', 'Show money as'), row('money.plural', 'Plural', 'Plural')];
  const page = renderCategoryPage(money, rows.map(r => ({ row: r })), { back: () => { backs += 1; } });
  assert.equal(page.getAttribute('class'), 'setw2');
  assert.equal(page.querySelector('h2').textContent, 'Money');
  const boxes = page.querySelectorAll('.sgrp');
  assert.deepEqual(boxes.map(b => b.querySelector('.gt').textContent), ['Coins', 'Plural']);
  page.querySelector('.back').click();
  assert.equal(backs, 1);
});

test('an empty category says so, and an extra card is drawn first', () => {
  installFakeDom();
  const help = categoryById('help');
  const empty = renderCategoryPage(help, [], {});
  assert.ok(empty.textContent.includes('Nothing to set here yet.'));
  const extra = renderCategoryPage(categoryById('prompts'), [], {}, [h('div', { class: 'extra-card' }, 'Your card')]);
  assert.equal(extra.textContent.includes('Nothing to set here yet.'), false);
  assert.ok(extra.querySelector('.extra-card'));
});

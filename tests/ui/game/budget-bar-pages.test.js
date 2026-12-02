import test from 'node:test';
import assert from 'node:assert/strict';
import { showsBudgetBar } from '../../../ui/game/budget-bar-pages.js';

test('the bar shows on Settings (every category is the same page) and on Diagnostics', () => {
  assert.equal(showsBudgetBar('settings'), true);
  assert.equal(showsBudgetBar('diagnostics'), true);
});

test('the bar is hidden on the PLAY pages: People, Calendar, Story and Pulse and checks', () => {
  for (const page of ['people', 'calendar', 'story', 'pulse']) assert.equal(showsBudgetBar(page), false, page);
});

test('Packs, the phone home and any unknown or missing page are hidden too', () => {
  for (const page of ['packs', 'home', 'map', 'nope', '', null, undefined]) assert.equal(showsBudgetBar(page), false, String(page));
});

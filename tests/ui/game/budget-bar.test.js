import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createBudgetBar } from '../../../ui/game/budget-bar.js';
import { budgetBar } from '../../../ui/select/budget-bar.js';

const limits = { tailBudget: 2000, contextShare: 40, maxChangeLines: 12, peopleBlockBudget: 4000 };
const sent = { used: 1600, total: 1600, room: 4000, people: 4200 };
const reply = { changeLines: { read: 12, of: 12 }, helpers: [] };

test('the bar starts hidden, is one button, and carries the card marker', () => {
  installFakeDom();
  const bar = createBudgetBar();
  assert.equal(bar.el.tagName.toLowerCase(), 'button');
  assert.equal(bar.el.getAttribute('type'), 'button');
  assert.equal(bar.el.getAttribute('class'), 'budgetbar');
  assert.equal(bar.el.dataset.card, 'budget-bar');
  assert.equal(bar.el.hasAttribute('hidden'), true);
});

test('show toggles the hidden attribute both ways', () => {
  installFakeDom();
  const bar = createBudgetBar();
  bar.show(true);
  assert.equal(bar.el.hasAttribute('hidden'), false);
  bar.show(false);
  assert.equal(bar.el.hasAttribute('hidden'), true);
});

test('set with no reply draws "No reply yet" and no items', () => {
  installFakeDom();
  const bar = createBudgetBar();
  bar.set(budgetBar({ sent, reply: null, limits }));
  assert.equal(bar.el.querySelectorAll('.bb-item').length, 0);
  assert.equal(bar.el.querySelector('.bb-empty').textContent, 'No reply yet');
  assert.match(bar.el.getAttribute('aria-label'), /^No reply yet\./);
});

test('set with a reply draws four items, each with its label, figure, level and bar width', () => {
  installFakeDom();
  const bar = createBudgetBar();
  bar.set(budgetBar({ sent, reply, limits }));
  const items = bar.el.querySelectorAll('.bb-item');
  assert.deepEqual(items.map(node => node.dataset.key), ['tailBudget', 'contextShare', 'maxChangeLines', 'peopleBlockBudget']);
  assert.deepEqual(items.map(node => node.dataset.level), ['amber', 'amber', 'amber', 'red']);
  assert.deepEqual(items.map(node => node.querySelector('.bb-name').textContent), ['Notes', 'Context', 'Changes', 'People']);
  assert.equal(items[0].querySelector('.bb-val').textContent, '1.6k / 2k');
  assert.equal(items[1].querySelector('.bb-val').textContent, '40%');
  assert.equal(items[0].querySelector('b').style.getPropertyValue('width'), '80%');
  assert.equal(items[3].querySelector('b').style.getPropertyValue('width'), '100%');
});

test('the aria label says each level in words, so colour is not the only signal', () => {
  installFakeDom();
  const bar = createBudgetBar();
  bar.set(budgetBar({ sent, reply, limits }));
  const label = bar.el.getAttribute('aria-label');
  assert.match(label, /Notes 1\.6k \/ 2k, close to the limit/);
  assert.match(label, /People 4\.2k \/ 4k, over the limit/);
  assert.match(label, /open Diagnostics, This reply/);
});

test('a tap or click calls onOpen, once per press', () => {
  installFakeDom();
  let opened = 0;
  const bar = createBudgetBar({ onOpen: () => { opened += 1; } });
  bar.set(budgetBar({ sent, reply, limits }));
  bar.el.click();
  bar.el.click();
  assert.equal(opened, 2);
});

test('the bar without an onOpen does nothing on a click', () => {
  installFakeDom();
  const bar = createBudgetBar();
  bar.set(budgetBar({ reply: null, limits }));
  assert.doesNotThrow(() => bar.el.click());
});

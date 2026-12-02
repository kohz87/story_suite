import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { zoomButtons } from '../../../../ui/tabs/world/zoom-buttons.js';

const byLabel = (group, label) => group.querySelectorAll('button').find(button => button.getAttribute('aria-label') === label);

test('the zoom group is labelled Zoom and has + − and reset buttons', () => {
  installFakeDom();
  const group = zoomButtons();
  assert.equal(group.className, 'world-zoom');
  assert.equal(group.getAttribute('role'), 'group');
  assert.equal(group.getAttribute('aria-label'), 'Zoom');
  assert.deepEqual(group.querySelectorAll('button').map(button => button.textContent), ['+', '−', '⟲']);
  assert.equal(byLabel(group, 'Expand map'), undefined, 'no expand button without onExpand');
});

test('each button calls its handler: + zooms in, − zooms out, reset restores the view', () => {
  installFakeDom();
  const calls = [];
  const group = zoomButtons({ onZoom: dir => calls.push(['zoom', dir]), onReset: () => calls.push(['reset']) });
  byLabel(group, 'Zoom in').click();
  byLabel(group, 'Zoom out').click();
  byLabel(group, 'Reset view').click();
  assert.deepEqual(calls, [['zoom', 1], ['zoom', -1], ['reset']]);
});

test('the expand button is last, marked for styling, and calls onExpand once per click', () => {
  installFakeDom();
  let expanded = 0;
  const group = zoomButtons({ onExpand: () => { expanded += 1; } });
  const buttons = group.querySelectorAll('button');
  assert.equal(buttons.length, 4);
  const expand = buttons[3];
  assert.equal(expand.textContent, '⤢');
  assert.equal(expand.getAttribute('aria-label'), 'Expand map');
  assert.equal(expand.dataset.act, 'expand');
  expand.click();
  assert.equal(expanded, 1);
});

test('the buttons are real buttons with type button, so they never submit a form', () => {
  installFakeDom();
  const group = zoomButtons({ onExpand: () => {} });
  for (const button of group.querySelectorAll('button')) assert.equal(button.getAttribute('type'), 'button');
});

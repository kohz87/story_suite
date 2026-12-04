// The search box and Explain switch above the game screen's Settings page: typing and pressing report the new value, and a redraw keeps the box's text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createSetupToolbar } from '../../../ui/game/setup-toolbar.js';

test('the bar has a labelled search box and an Explain switch that starts off', () => {
  installFakeDom();
  const bar = createSetupToolbar();
  assert.equal(bar.el.className.includes('sbar'), true);
  const box = bar.el.querySelector('.psrch');
  assert.equal(box.getAttribute('aria-label'), 'Search settings');
  assert.equal(box.getAttribute('placeholder'), 'Search every setting…');
  assert.equal(bar.el.querySelector('.explain').getAttribute('aria-pressed'), 'false');
});

test('typing reports every change of the box; pressing Explain reports the new state', () => {
  installFakeDom();
  const typed = [];
  const pressed = [];
  const bar = createSetupToolbar({ onQuery: text => typed.push(text), onExplain: on => pressed.push(on) });
  const box = bar.el.querySelector('.psrch');
  box.value = 'tone';
  box.dispatchEvent({ type: 'input' });
  bar.el.querySelector('.explain').dispatchEvent({ type: 'click' });
  bar.el.querySelector('.explain').dispatchEvent({ type: 'click' });
  assert.deepEqual(typed, ['tone']);
  assert.deepEqual(pressed, [true, false]);
});

test('draw sets the box text and the switch without replacing the box', () => {
  installFakeDom();
  const bar = createSetupToolbar({ query: '' });
  const box = bar.el.querySelector('.psrch');
  bar.draw({ query: 'clock', explain: true });
  assert.equal(bar.el.querySelector('.psrch'), box);
  assert.equal(box.value, 'clock');
  assert.equal(bar.el.querySelector('.explain').getAttribute('aria-pressed'), 'true');
});

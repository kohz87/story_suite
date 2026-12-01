import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createSettingsOverlay } from '../../../ui/settings/overlay.js';
import { createBackStack } from '../../../ui/runtime/back-stack.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const settings = buildSettings();
const make = (extra = {}) => {
  const doc = installFakeDom();
  const ov = createSettingsOverlay({ doc, settings, subtitle: 'this chat: Ersveil · Astra', ...extra });
  return { doc, ov };
};
const page = ov => ov.el.querySelector('.sbody').getAttribute('data-page');

test('mounts hidden with the game screen header, the Setup column and the first category on the page', () => {
  const { ov } = make();
  assert.equal(ov.el.hasAttribute('hidden'), true);
  assert.equal(ov.isOpen(), false);
  assert.equal(ov.el.querySelector('.shd b').textContent, 'Game screen');
  assert.equal(ov.el.querySelector('.shd small').textContent, ' · this chat: Ersveil · Astra');
  assert.deepEqual(ov.el.querySelectorAll('.gnav .gi').map(n => n.textContent), ['People', 'Calendar', 'Story', 'Pulse and checks', 'Settings', 'Diagnostics', 'Packs']);
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'What the suite tracks');
});

test('a Play page in the left column hands the screen to the game screen (onPlay with its id)', () => {
  const picked = [];
  const { ov } = make({ onPlay: id => picked.push(id) });
  ov.open();
  ov.el.querySelector('.gnav [data-play="calendar"]').click();
  assert.deepEqual(picked, ['calendar']);
});

test('open and close show and hide, call onClose once and ignore repeats', () => {
  let closed = 0;
  const { ov } = make({ onClose: () => { closed += 1; } });
  assert.equal(ov.open(), true);
  assert.equal(ov.open(), false);
  assert.equal(ov.el.hasAttribute('hidden'), false);
  assert.equal(ov.close(), true);
  assert.equal(ov.close(), false);
  assert.equal(closed, 1);
  ov.el.querySelector('.x').click();
  assert.equal(closed, 1);
});

test('the left column switches category and marks it current; unknown ids are refused', () => {
  const { ov } = make();
  ov.open();
  ov.el.querySelector('.gnav [data-category="look"]').click();
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'Look');
  assert.equal(ov.el.querySelector('.gnav [data-category="look"]').getAttribute('aria-current'), 'true');
  assert.equal(ov.el.querySelectorAll('.spage .srow').length, 5);
  assert.equal(ov.show('nope'), false);
  assert.equal(ov.show('rpg'), true);
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'Text RPG');
});

test('the older page ids still open their new places', () => {
  const { ov } = make();
  ov.open();
  for (const [id, name] of [['start', 'What the suite tracks'], ['director', 'Cast and names'], ['tools', 'Diagnostics'], ['packs', 'Packs']]) {
    assert.equal(ov.show(id), true, id);
    assert.equal(ov.el.querySelector('.spage h2').textContent, name);
  }
});

test('open(id) lands on that section; renderSection can take over the page and falls back on null', () => {
  const seen = [];
  const { ov } = make({
    renderSection: (s, ctx) => { seen.push([s.id, typeof ctx.onChange, typeof ctx.go]); return s.id === 'models' ? globalThis.document.createElement('p') : null; },
  });
  ov.open('models');
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'Connections and calls');
  assert.equal(ov.el.querySelectorAll('.spage .srow').length, 0);
  ov.show('look');
  assert.equal(ov.el.querySelectorAll('.spage .srow').length, 5);
  assert.ok(seen.some(x => x[0] === 'models' && x[2] === 'function'));
});

test('row changes and button actions reach the callbacks with the row key', () => {
  const got = [];
  const { ov } = make({ onChange: (k, v) => got.push(['c', k, v]), onAction: (k, l) => got.push(['a', k, l]) });
  ov.open('look');
  ov.el.querySelector('.srow[data-key="host.sendPending"] .sw').click();
  ov.show('addons');
  ov.el.querySelector('.spage .btn2').click();
  assert.deepEqual(got[0], ['c', 'host.sendPending', false]);
  assert.equal(got[1][0], 'a');
});

test('typing a query shows search results and clears the section mark; clearing returns', () => {
  const { ov } = make();
  ov.open('look');
  const box = ov.el.querySelector('.sbar input');
  box.value = 'story'; box.dispatch('input');
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'Search');
  assert.ok(ov.el.querySelectorAll('.spage .sgrp').length >= 2);
  assert.equal(ov.el.querySelectorAll('.gnav .si3').filter(b => b.getAttribute('aria-current') === 'true').length, 0);
  assert.ok(ov.el.querySelector('.spage .gt').textContent.includes(' › '), 'a hit names its category and sub-group');
  box.value = ''; box.dispatch('input');
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'Look');
  ov.show('suite');
  ov.setQuery('plan spoilers');
  assert.equal(ov.el.querySelector('.spage .fine').textContent, 'Nothing found.', 'the Story and Pulse and checks rows are not Settings rows');
  ov.setQuery('zzzz');
  assert.equal(ov.el.querySelector('.spage .fine').textContent, 'Nothing found.');
});

test('phone flow: home, then Settings\u2019 category list, a pick opens the category, ‹ Settings returns to the list', () => {
  const { ov } = make();
  ov.open();
  assert.equal(page(ov), 'home');
  ov.el.querySelector('.ghome [data-top="settings"]').click();
  assert.equal(page(ov), 'list');
  ov.el.querySelector('.phonelist [data-category="world"]').click();
  assert.equal(page(ov), 'page');
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'World and time');
  ov.el.querySelector('.sback').click();
  assert.equal(page(ov), 'list');
  ov.setQuery('skin');
  assert.equal(page(ov), 'page');
});

test('Escape steps back (category → list → home) before it closes the overlay', () => {
  const backStack = createBackStack();
  const { doc, ov } = make({ backStack });
  const unbind = backStack.bindDocument(doc);
  ov.open();
  assert.equal(backStack.hasLayer('settings'), true);
  ov.el.querySelector('.ghome [data-top="settings"]').click();
  ov.el.querySelector('.phonelist [data-category="look"]').click();
  assert.equal(page(ov), 'page');
  backStack.pop();
  assert.equal(page(ov), 'list');
  assert.equal(ov.isOpen(), true);
  ov.setQuery('skin');
  backStack.pop();
  assert.equal(ov.el.querySelector('.sbar input').value, '');
  assert.equal(ov.isOpen(), true);
  while (page(ov) !== 'home') backStack.pop();
  assert.equal(ov.isOpen(), true);
  backStack.pop();
  assert.equal(ov.isOpen(), false);
  assert.equal(backStack.size(), 0);
  unbind();
});

test('closing by hand releases the back-stack entry', () => {
  const backStack = createBackStack();
  const { ov } = make({ backStack });
  ov.open();
  ov.close();
  assert.equal(backStack.size(), 0);
});

test('destroy removes the overlay, and open afterwards does nothing', () => {
  const { doc, ov } = make();
  ov.open();
  ov.destroy();
  assert.equal(doc.body.querySelector('.sov'), null);
  assert.equal(ov.open(), false);
  ov.destroy();
});

test('an empty view-model still mounts', () => {
  const doc = installFakeDom();
  const ov = createSettingsOverlay({ doc });
  assert.equal(ov.open(), true);
  assert.equal(ov.el.querySelectorAll('.spage .sgrp').length, 0);
});

test('another Settings page opens at its top: a side or list pick resets the scroller, a redraw on the same page keeps it (soak #7)', () => {
  const { ov } = make();
  ov.open();
  const scroller = ov.el.querySelector('.smain');
  ov.el.querySelector('.gnav [data-category="rpg"]').click();
  scroller.scrollTop = 550;
  ov.setQuery('');
  assert.equal(scroller.scrollTop, 550, 'a redraw of the same page keeps the place');
  ov.el.querySelector('.gnav [data-category="people"]').click();
  assert.equal(ov.el.querySelector('.spage h2').textContent, 'People');
  assert.equal(scroller.scrollTop, 0, 'People opens at the top, not mid-page');
  scroller.scrollTop = 400;
  ov.el.querySelector('.sback').click();
  assert.equal(scroller.scrollTop, 0, 'the phone list opens at its top too');
  scroller.scrollTop = 300;
  ov.el.querySelector('.phonelist [data-category="money"]').click();
  assert.equal(scroller.scrollTop, 0);
});

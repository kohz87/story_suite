import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { GAME_NAV_GROUPS, gameNavItems, gamePageLabel } from '../../../ui/game/nav-items.js';
import { createGameFrame } from '../../../ui/game/frame.js';
import { buildPhoneHome } from '../../../ui/game/phone-home.js';
import { createGameScreen } from '../../../ui/game/game-screen.js';

test('the nav is PLAY then SETUP in the mock order, and labels its pages', () => {
  assert.deepEqual(GAME_NAV_GROUPS.map(g => g.group), ['PLAY', 'SETUP']);
  assert.deepEqual(gameNavItems().map(i => i.id), ['people', 'calendar', 'story', 'pulse', 'settings', 'diagnostics', 'packs']);
  assert.equal(gamePageLabel('pulse'), 'Pulse and checks');
  assert.equal(gamePageLabel('home'), 'Game screen');
  assert.equal(Object.isFrozen(GAME_NAV_GROUPS), true);
});

test('the frame marks the active nav item and the page, and sends nav picks and close', () => {
  installFakeDom();
  const picked = [];
  let closed = 0;
  const frame = createGameFrame({ title: 'Game screen', onPick: id => picked.push(id), onClose: () => { closed += 1; } });
  frame.show('calendar', null, 'Calendar');
  assert.equal(frame.el.dataset.page, 'calendar');
  const on = frame.el.querySelectorAll('.gnav-item.on');
  assert.equal(on.length, 1);
  assert.equal(on[0].dataset.page, 'calendar');
  assert.equal(on[0].getAttribute('aria-current'), 'page');
  frame.el.querySelector('[data-page="story"]').click();
  frame.el.querySelector('[data-act="back"]').click();
  frame.el.querySelector('[data-act="close"]').click();
  assert.deepEqual(picked, ['story', 'home']);
  assert.equal(closed, 1);
});

test('the phone home lists every page and opens the one tapped', () => {
  installFakeDom();
  const opened = [];
  const home = buildPhoneHome([{ id: 'people', label: 'People', sub: '12 met' }, { id: 'packs', label: 'Packs' }], id => opened.push(id));
  const rows = home.querySelectorAll('.ghome-row');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].textContent, 'People12 met›');
  assert.equal(rows[1].querySelector('small'), null);
  rows[1].click();
  assert.deepEqual(opened, ['packs']);
});

test('the screen opens the home by default, shows a page builder, and marks unknown pages as not built', () => {
  installFakeDom();
  let built = 0;
  const screen = createGameScreen({
    pages: { people: () => { built += 1; return globalThis.document.createElement('p'); } },
    homeSub: () => ({ people: '3 here' }),
  });
  assert.equal(screen.current(), 'home');
  assert.equal(screen.el.querySelectorAll('.ghome-row').length, 7);
  screen.show('people');
  assert.equal(screen.current(), 'people');
  assert.equal(built, 1);
  screen.refresh();
  assert.equal(built, 2);
  screen.show('packs');
  assert.equal(screen.el.querySelector('[data-pending="packs"]').textContent, 'This page is not built yet.');
  screen.show('nowhere');
  assert.equal(screen.current(), 'home');
});

test('a nav item that is a link opens its own window and leaves the page; a redraw keeps the page\'s own memo', () => {
  installFakeDom();
  const linked = [];
  const memos = [];
  const screen = createGameScreen({
    pages: { story: memo => { memos.push(memo); return globalThis.document.createElement('p'); } },
    links: { settings: () => linked.push('settings') }, head: () => ({ name: 'Rav', sub: 'Pack · 1 Oct' }), initial: 'story',
  });
  screen.el.querySelector('.gnav-item[data-page="settings"]').click();
  screen.refresh();
  assert.deepEqual(linked, ['settings']);
  assert.equal(screen.current(), 'story');
  assert.equal(memos[0], memos[1]);
  assert.equal(screen.el.querySelector('.gsub').textContent, '· Pack · 1 Oct');
  assert.equal(screen.el.querySelector('.gface').textContent, 'R');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { createBackStack } from '../../../../ui/runtime/back-stack.js';
import { h } from '../../../../ui/kit/dom.js';
import { zoomButtons } from '../../../../ui/tabs/world/zoom-buttons.js';
import { openMapWindow } from '../../../../ui/tabs/world/map-window.js';

// The World tab as the map draws it: the map's frame (the box and the zoom group) and the Route box's slot, in a tab, in a suite window.
function world() {
  const doc = installFakeDom();
  const suite = doc.createElement('div');
  suite.className = 'su-root';
  doc.body.appendChild(suite);
  const tab = doc.createElement('div');
  tab.className = 'world-tab';
  suite.appendChild(tab);
  const calls = [];
  const box = h('div', { class: 'mapbox', dataset: { map: 'box' } });
  box.dataset.zoom = '2.5';
  const frame = h('section', { class: 'world-map', dataset: { part: 'map' } }, box,
    zoomButtons({ onZoom: dir => calls.push(['zoom', dir]), onReset: () => calls.push(['reset']), onExpand: () => calls.push(['expand']) }));
  const route = h('div', { class: 'world-route-slot' });
  tab.appendChild(h('div', { class: 'world-col' }, frame));
  tab.appendChild(h('div', { class: 'world-col' }, route));
  const opener = h('button', { type: 'button', id: 'opener' }, 'Expand');
  tab.appendChild(opener);
  return { doc, suite, tab, box, frame, route, calls, opener, backStack: createBackStack() };
}

const windowOf = w => w.suite.querySelector('.map-window');

test('the window is the game screen frame over the suite, labelled as the map, with the map and the route box inside', () => {
  const w = world();
  w.opener.focus();
  const win = openMapWindow([w.frame, w.route], { doc: w.doc, backStack: w.backStack });
  const el = windowOf(w);
  assert.equal(el, win.el);
  assert.equal(el.parentNode, w.suite, 'it is drawn in the suite window, so it has the game screen box');
  assert.equal(el.className, 'gframe map-window');
  assert.equal(el.getAttribute('role'), 'dialog');
  assert.equal(el.getAttribute('aria-modal'), 'true');
  assert.equal(el.getAttribute('aria-label'), 'Map');
  assert.equal(el.querySelector('.gtitle').textContent, 'Map');
  assert.equal(el.querySelector('.gbody').contains(w.frame), true);
  assert.equal(el.querySelector('.gbody').contains(w.route), true);
  assert.equal(win.isOpen(), true);
});

test('the map keeps its identity and state: the same box with its zoom, and its controls, while the window is open', () => {
  const w = world();
  openMapWindow([w.frame, w.route], { doc: w.doc, backStack: w.backStack });
  assert.equal(windowOf(w).querySelector('[data-map="box"]'), w.box);
  assert.equal(w.box.dataset.zoom, '2.5');
  const buttons = windowOf(w).querySelectorAll('.world-zoom button').map(button => button.getAttribute('aria-label'));
  assert.deepEqual(buttons, ['Zoom in', 'Zoom out', 'Reset view', 'Expand map']);
  windowOf(w).querySelectorAll('.world-zoom button')[0].click();
  windowOf(w).querySelectorAll('.world-zoom button')[2].click();
  assert.deepEqual(w.calls, [['zoom', 1], ['reset']]);
});

test('closing puts the map and the route box back in their places in the tab, with the same zoom, and gives focus to the opener', () => {
  const w = world();
  w.opener.focus();
  const win = openMapWindow([w.frame, w.route], { doc: w.doc, backStack: w.backStack });
  assert.equal(w.tab.querySelectorAll('.park-mark').length, 2, 'a marker is kept where the map and the route box were');
  assert.equal(win.close(), true);
  assert.equal(windowOf(w), null, 'no stale window is left in the suite');
  assert.equal(w.frame.parentNode.className, 'world-col');
  assert.equal(w.frame.parentNode.parentNode, w.tab);
  assert.equal(w.route.parentNode.className, 'world-col');
  assert.equal(w.box.dataset.zoom, '2.5');
  assert.equal(w.doc.activeElement, w.opener);
  assert.equal(w.tab.querySelectorAll('.park-mark').length, 0, 'the markers are gone');
  assert.equal(win.isOpen(), false);
});

test('Escape closes the window, and so does the close button; a repeat close is false and onClose runs once', () => {
  const w = world();
  let closed = 0;
  const first = openMapWindow([w.frame], { doc: w.doc, onClose: () => { closed += 1; } });   // (without a back stack the window takes Escape itself)
  windowOf(w).dispatch('keydown', { key: 'Escape' });
  assert.equal(windowOf(w), null);
  assert.equal(first.close(), false);
  assert.equal(closed, 1);
  const second = openMapWindow([w.frame], { doc: w.doc, backStack: w.backStack, onClose: () => { closed += 1; } });
  windowOf(w).querySelector('[data-act="close"]').click();
  assert.equal(windowOf(w), null);
  assert.equal(second.isOpen(), false);
  assert.equal(closed, 2);
  assert.equal(w.frame.parentNode.className, 'world-col');
});

test('the back stack holds one sheet-level entry while open; Escape through the stack closes the window', () => {
  const w = world();
  openMapWindow([w.frame], { doc: w.doc, backStack: w.backStack });
  assert.equal(w.backStack.hasLayer('sheet'), true);
  assert.equal(w.backStack.handleKeydown({ key: 'Escape', preventDefault() {} }), true);
  assert.equal(windowOf(w), null);
  assert.equal(w.backStack.hasLayer('sheet'), false);
});

test('a window with no parts still opens and closes; the close button has the close label', () => {
  const w = world();
  const win = openMapWindow([], { doc: w.doc, backStack: w.backStack, title: 'Map of the coast' });
  assert.equal(windowOf(w).querySelector('.gtitle').textContent, 'Map of the coast');
  assert.equal(windowOf(w).querySelector('.gx').getAttribute('aria-label'), 'Close the map');
  win.close();
  assert.equal(windowOf(w), null);
});

test('no class in the window starts with ad, banner, sponsor or promo', () => {
  const w = world();
  openMapWindow([w.frame, w.route], { doc: w.doc, backStack: w.backStack });
  const classes = windowOf(w).querySelectorAll('*').flatMap(node => String(node.className ?? '').split(/\s+/)).filter(Boolean);
  assert.ok(classes.length > 5);
  assert.deepEqual(classes.filter(name => /^(ad|banner|sponsor|promo)/.test(name)), []);
});

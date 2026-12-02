import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { worldFor } from '../../../../ui/fixtures/world.js';
import { createBackStack } from '../../../../ui/runtime/back-stack.js';
import { worldTab } from '../../../../ui/tabs/world/world.js';

function setup(variant = 'default', extra = {}) {
  const went = [];
  const edits = [];
  const back = createBackStack();
  const ctx = { rpg: true, back, go: (t, a) => went.push([t, a]), edit: t => edits.push(t), ...extra };
  const tab = worldTab(worldFor(variant), ctx);
  return { tab, went, edits, back };
}

test('World is the map over the Route, Nearby and no view switch', () => {
  installFakeDom();
  const { tab } = setup();
  assert.equal(tab.dataset.tab, 'world');
  assert.equal(tab.querySelector('.seg.wseg'), null);
  assert.ok(tab.querySelector('[data-card="map"]'));
  assert.deepEqual(tab.querySelectorAll('.su-fold').map(box => box.dataset.fold), ['route', 'nearby']);
  assert.equal(tab.querySelector('.world-you').textContent, 'You are here · Bluewatch');
});

test('tapping a place opens its sheet, marks it selected, and closing clears both', () => {
  installFakeDom();
  const { tab, back } = setup();
  tab.querySelector('[data-pl="auvoth"]').click();
  assert.ok(tab.querySelector('[data-sheet="place"]'));
  assert.equal(tab.querySelector('.wsheet .dn').textContent, 'Auvoth');
  assert.deepEqual(tab.querySelectorAll('.pl.sel').map(g => g.dataset.pl), ['auvoth']);
  assert.equal(back.top().layer, 'sheet');
  tab.querySelector('.wsheet .x').click();
  assert.equal(tab.querySelector('[data-sheet="place"]'), null);
  assert.equal(tab.querySelectorAll('.pl.sel').length, 0);
  assert.equal(back.top(), null);
});

test('Escape through the back-stack closes the sheet; opening another place replaces it', () => {
  installFakeDom();
  const { tab, back } = setup();
  tab.querySelector('[data-pl="hollin"]').click();
  tab.querySelector('[data-pl="oldweir"]').click();
  assert.equal(tab.querySelectorAll('[data-sheet="place"]').length, 1);
  assert.equal(tab.querySelector('.wsheet .dn').textContent, 'Old Weir');
  back.back();
  assert.equal(tab.querySelector('[data-sheet="place"]'), null);
  assert.equal(back.top(), null);
});

test('the scrim closes the sheet; the sheet works without a back-stack', () => {
  installFakeDom();
  const { tab } = setup('default', { back: null });
  tab.querySelector('[data-pl="auvoth"]').click();
  tab.querySelector('[data-sheet="place"]').click();
  assert.equal(tab.querySelector('[data-sheet="place"]'), null);
});

test('People links and Edit buttons go through ctx; a Nearby row opens its place sheet', () => {
  installFakeDom();
  const { tab, went, edits } = setup();
  tab.querySelector('[data-pl="bluewatch"]').click();
  tab.querySelector('.plink').click();
  assert.deepEqual(went, [['people', { personId: 'temiwa' }]]);
  tab.querySelector('.wsheet .ed').click();
  assert.deepEqual(edits.map(e => [e.kind, e.id, e.current.name]), [['place', 'bluewatch', 'Bluewatch']]);
  tab.querySelector('.world-nr[data-place="oldweir"]').click();
  assert.equal(tab.querySelector('.wsheet .dn').textContent, 'Old Weir');
});

test('opening a place aims the Route box and the map line at it, from a read of the world view; the destination and travel type are kept for the next build', () => {
  installFakeDom();
  const asked = [];
  const routeTo = to => ({ fromId: 'bluewatch', toId: to, from: 'Bluewatch', to: to === 'wolfmere' ? 'Wolfmere Outpost' : to, path: ['bluewatch', to], modes: { 'On foot': { time: '3 days', via: '' }, Horse: { time: '2 days', via: '' } } });
  const port = { view: (tabId, args) => { asked.push([tabId, args]); return { route: routeTo(args.to) }; }, command: () => assert.fail('the World tab sends no command here') };
  const tab = worldTab(worldFor(), { port });
  tab.querySelector('[data-pl="wolfmere"]').click();
  assert.deepEqual(asked, [['world', { to: 'wolfmere' }]]);
  assert.equal(tab.querySelectorAll('.world-end')[1].querySelector('button, b').textContent, 'Wolfmere Outpost');
  tab.querySelector('.world-travel [data-value="Horse"]').click();
  assert.equal(tab.querySelector('.world-mid b').textContent, '2 days');
  const again = worldTab(worldFor(), { port });
  assert.equal(again.querySelectorAll('.world-end')[1].querySelector('button, b').textContent, 'Wolfmere Outpost');
  assert.equal(again.querySelector('.world-mid b').textContent, '2 days');
});

test('the zoom buttons change the map view and reset brings the opening view back', () => {
  installFakeDom();
  const { tab } = setup();
  const box = () => tab.querySelector('svg.mp').getAttribute('viewBox');
  const start = box();
  tab.querySelector('.world-zoom [aria-label="Zoom in"]').click();
  assert.notEqual(box(), start);
  tab.querySelector('.world-zoom [aria-label="Reset view"]').click();
  assert.equal(box(), start);
});

test('the expand button opens the map in a window; Escape closes it with the same view', () => {
  const doc = installFakeDom();
  const root = doc.createElement('div');
  root.className = 'su-root';
  doc.body.appendChild(root);
  const { tab, back } = setup();
  root.appendChild(tab);
  const box = () => root.querySelector('svg.mp').getAttribute('viewBox');
  tab.querySelector('.world-zoom [aria-label="Zoom in"]').click();
  const zoomed = box();
  tab.querySelector('.world-zoom [data-act="expand"]').click();
  const win = root.querySelector('.map-window');
  assert.ok(win);
  back.pop?.();
  assert.ok(!root.querySelector('.map-window'));
  assert.equal(box(), zoomed);
  assert.ok(tab.querySelector('.world-zoom [data-act="expand"]'));
});

test('with a place sheet open in the window, Escape through the back-stack closes only the sheet', () => {
  const doc = installFakeDom();
  const root = doc.createElement('div');
  root.className = 'su-root';
  doc.body.appendChild(root);
  const { tab, back } = setup();
  root.appendChild(tab);
  tab.querySelector('.world-zoom [data-act="expand"]').click();
  const win = root.querySelector('.map-window');
  win.querySelector('[data-pl="auvoth"]').click();
  assert.ok(win.querySelector('[data-sheet="place"]'));
  back.pop();
  assert.ok(!win.querySelector('[data-sheet="place"]'));
  assert.ok(root.querySelector('.map-window'));
  back.pop();
  assert.ok(!root.querySelector('.map-window'));
});

test('Story-only chats hide danger words in the sheet', () => {
  installFakeDom();
  const { tab } = setup('default', { rpg: false });
  tab.querySelector('[data-pl="wolfmere"]').click();
  assert.equal(tab.querySelector('.wsheet .dz'), null);
});

test('an empty world, or no world at all, shows a note and no cards', () => {
  installFakeDom();
  for (const w of [worldFor('empty'), undefined, {}, { places: null }]) {
    const tab = worldTab(w);
    assert.equal(tab.querySelectorAll('[data-card]').length, 0);
    assert.match(tab.textContent, /Nothing is known about the world yet/);
  }
});

test('the fight-open variant opens on a map with the bridge and the road trip line', () => {
  installFakeDom();
  const { tab } = setup('fightOpen');
  assert.ok(tab.querySelector('[data-pl="auvoth-bridge"]'));
  assert.equal(tab.querySelectorAll('path.trip').length, 1);
});

test('World is built without innerHTML', () => {
  installFakeDom();
  const { tab } = setup();
  assert.equal(tab.innerHTML.includes('<'), false);
});

test('an unmapped place in Nearby or on the Route has a sheet, and the Route moves to it with the travel type kept', () => {
  installFakeDom();
  const shrine = { id: 'shrine', name: 'Hill shrine', kind: 'shrine', region: null, visited: false, here: false };
  const routeTo = to => ({ fromId: 'bluewatch', toId: to, from: 'Bluewatch', to: to === 'shrine' ? 'Hill shrine' : to, path: ['bluewatch', to], modes: { 'On foot': { time: '1 day', via: '' }, Horse: { time: '½ day', via: '' } } });
  const port = { view: (_tab, args) => ({ route: routeTo(args.to) }), command: () => assert.fail('no command') };
  const world = { ...worldFor(), unmapped: [shrine], route: routeTo('oldweir'), nearby: [{ id: 'shrine', name: 'Hill shrine' }] };
  const tab = worldTab(world, { port });
  tab.querySelector('.world-travel [data-value="Horse"]').click();
  tab.querySelector('.world-nr[data-place="shrine"]').click();
  assert.equal(tab.querySelector('.wsheet .dn').textContent, 'Hill shrine');
  assert.equal(tab.querySelectorAll('.world-end')[1].querySelector('button, b').textContent, 'Hill shrine');
  assert.equal(tab.querySelector('.world-mid b').textContent, '½ day');
  assert.equal(tab.querySelector('.world-travel [data-value="Horse"]').getAttribute('aria-pressed'), 'true');
});

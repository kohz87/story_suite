// The World body: the map frame with zoom and the you-are-here label, the route, Here and now lines, and Nearby rows opening their sheets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { h } from '../../../../ui/kit/dom.js';
import { worldView } from '../../../../ui/tabs/world/world-view.js';

const places = [
  { id: 'bw', name: 'Bluewatch', kind: 'town', x: 0, y: 0, here: true },
  { id: 'mp', name: 'Milepost Four', kind: 'post', x: 3, y: 4 },
  { id: 'kp', name: 'Kingfisher Post', kind: 'post', x: 30, y: 40 },
];
const route = { fromId: 'bw', toId: 'kp', from: 'Bluewatch', to: 'Kingfisher Post', modes: { 'On foot': { time: '1 day', via: '' } } };
const nearby = [{ id: 'mp', name: 'Milepost Four', time: '½ day' }, { id: 'kp', name: 'Kingfisher Post', time: '1½ days' }];

test('the map frame carries the you-are-here label and zoom buttons that call the handlers', () => {
  installFakeDom();
  const zooms = [];
  let reset = 0;
  let expanded = 0;
  const root = worldView({ places }, { map: h('svg', null), onZoom: d => zooms.push(d), onReset: () => { reset += 1; }, onExpand: () => { expanded += 1; } });
  assert.equal(root.className, 'world-view');
  assert.equal(root.querySelector('.world-you').textContent, 'You are here · Bluewatch');
  const buttons = root.querySelectorAll('.world-zoom button');
  buttons[0].dispatch('click');
  buttons[1].dispatch('click');
  buttons[2].dispatch('click');
  assert.deepEqual(zooms, [1, -1]);
  assert.equal(reset, 1);
  root.querySelector('[data-act="expand"]').dispatch('click');
  assert.equal(expanded, 1);
  assert.ok(root.mapFrame && root.routeSlot);
});

test('Nearby lists the closest places and a row opens its place', () => {
  installFakeDom();
  const opened = [];
  const root = worldView({ places, nearby }, { openPlace: id => opened.push(id) });
  const rows = root.querySelectorAll('.world-nr');
  assert.deepEqual(rows.map(r => [r.querySelector('span').textContent, r.querySelector('small').textContent]), [['Milepost Four', '½ day'], ['Kingfisher Post', '1½ days']]);
  rows[1].dispatch('click');
  assert.deepEqual(opened, ['kp']);
});

test('the route box shows the trip, and Here and now shows lines without highlights', () => {
  installFakeDom();
  const root = worldView({
    places,
    route,
    conditions: { place: 'Bluewatch', rows: [{ name: 'tolls-raised', means: 'roads cost more' }] },
  }, { travel: null });
  assert.equal(root.querySelector('.world-route .world-mid b').textContent, '1 day');
  assert.equal(root.querySelector('.world-line b').textContent, 'Tolls raised');
  assert.equal(root.querySelector('.world-line span').textContent, 'roads cost more');
  assert.equal(root.querySelector('.world-line').classList.contains('on'), false);
});

test('setRoute swaps the Route box; the three boxes fold', () => {
  installFakeDom();
  const root = worldView({ places, nearby, route }, {});
  assert.deepEqual(root.querySelectorAll('.su-fold').map(f => f.dataset.fold), ['route', 'nearby']);
  root.setRoute({ ...route, to: 'Milepost Four', toId: 'mp' });
  assert.equal(root.querySelectorAll('.world-route').length, 1);
  assert.equal(root.querySelectorAll('.world-end b')[1].textContent, 'Milepost Four');
});

test('with no places or route the boxes that have nothing are left out', () => {
  installFakeDom();
  const root = worldView({}, {});
  assert.equal(root.querySelector('.world-route'), null);
  assert.equal(root.querySelector('.world-nearby'), null);
  assert.equal(root.querySelector('.world-now'), null);
  assert.equal(root.querySelector('.world-you'), null);
  assert.equal(root.querySelector('.world-map-empty').textContent, 'No map yet.');
});

test('a Route box built for another place keeps the chip chosen on this tab', () => {
  installFakeDom();
  const two = { ...route, modes: { 'On foot': { time: '1 day', via: '' }, Horse: { time: '½ day', via: '' } } };
  const chosen = [];
  const root = worldView({ places, route: two }, { travel: null, onTravel: type => chosen.push(type) });
  root.querySelectorAll('.world-travel button')[1].dispatch('click');
  root.setRoute({ ...two, to: 'Milepost Four', toId: 'mp' });
  assert.deepEqual(chosen, ['Horse']);
  assert.equal(root.querySelector('.world-mid b').textContent, '½ day');
  assert.equal(root.querySelectorAll('.world-travel button')[1].getAttribute('aria-pressed'), 'true');
});

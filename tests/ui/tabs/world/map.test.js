import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { worldFor } from '../../../../ui/fixtures/world.js';
import { checkShape } from '../../../../ui/contract/shapes.js';
import { WORLD_SHAPE } from '../../../../ui/contract/world.js';
import { mapCard, placeGlyph, fitBox, markSelected } from '../../../../ui/tabs/world/map.js';
import { fitView, zoomLimits } from '../../../../ui/tabs/world/map-view.js';

const make = (variant, state = { selected: null }, ctx = {}) => {
  const opened = [];
  const card = mapCard(worldFor(variant), state, { openPlace: id => opened.push(id) }, ctx);
  return { card, opened, state };
};
const viewBox = card => card.querySelector('svg.mp').getAttribute('viewBox').split(' ').map(Number);

test('world fixture variants match the World shape', () => {
  for (const v of ['default', 'fightOpen', 'empty']) assert.deepEqual(checkShape(worldFor(v), WORLD_SHAPE), [], v);
});

test('placeGlyph maps place kinds to glyph names, towns as the fallback', () => {
  assert.equal(placeGlyph('Port town'), 'port');
  assert.equal(placeGlyph('Ford and mill'), 'ford');
  assert.equal(placeGlyph('Free city'), 'city');
  assert.equal(placeGlyph('Village'), 'village');
  assert.equal(placeGlyph('Frontier outpost'), 'outpost');
  assert.equal(placeGlyph('Watchtower'), 'tower');
  assert.equal(placeGlyph('Ruin'), 'ruin');
  assert.equal(placeGlyph('Market town'), 'town');
  assert.equal(placeGlyph(undefined), 'town');
});

test('fitBox fits points with padding and the height/width ratio; no points gives the base box', () => {
  const box = fitBox([{ x: 100, y: 100 }, { x: 300, y: 200 }], 50, 0.5);
  assert.equal(box.w, 400);
  assert.equal(box.h, 200);
  assert.equal(box.x + box.w / 2, 200);
  assert.equal(box.y + box.h / 2, 150);
  assert.deepEqual(fitBox([]), { x: 0, y: 0, w: 1000, h: 700 });
  const tall = fitBox([{ x: 0, y: 0 }, { x: 10, y: 400 }], 0, 1);
  assert.equal(tall.w, 400);
  const wide = fitBox([{ x: 0, y: 0 }, { x: 600, y: 10 }], 0, 1);
  assert.equal(wide.w, 600);
});

test('map card draws every place, roads, tracks, the trip line and your marker', () => {
  installFakeDom();
  const { card } = make('default');
  assert.equal(card.dataset.card, 'map');
  assert.equal(card.querySelectorAll('[data-pl]').length, 9);
  assert.equal(card.querySelectorAll('path.road').length, 4);
  assert.equal(card.querySelectorAll('path.track').length, 4);
  assert.equal(card.querySelectorAll('path.trip').length, 1);
  assert.equal(card.querySelectorAll('.you').length, 1);
  assert.equal(card.querySelectorAll('.pl.far').length, 5);
  assert.equal(card.querySelectorAll('.news').length, 0, 'news lives in the Journal');
  assert.equal(card.querySelectorAll('.pl svg').length, 0, 'plain dots, no glyphs');
  assert.equal(card.querySelectorAll('.pl.at').length, 1);
  assert.ok(card.querySelectorAll('.pl.ontrip').length >= 1);
  assert.ok(card.querySelectorAll('.rgn').length >= 1, 'region names that fit are drawn');
  assert.equal(card.querySelector('[data-pl="bluewatch"]').getAttribute('aria-label'), 'Bluewatch');
});

test('tapping or pressing Enter on a place opens it; other keys do not', () => {
  installFakeDom();
  const { card, opened } = make('default');
  card.querySelector('[data-pl="auvoth"]').click();
  card.querySelector('[data-pl="oldweir"]').dispatch('keydown', { key: 'Enter' });
  card.querySelector('[data-pl="hollin"]').dispatch('keydown', { key: 'a' });
  assert.deepEqual(opened, ['auvoth', 'oldweir']);
});

test('the map opens centred on where you are, never wider than a fit of every place', () => {
  installFakeDom();
  const places = worldFor('default').places;
  for (const width of [390, 820]) {
    const vb = viewBox(make('default', undefined, { width }).card);
    assert.equal(Math.round(vb[0] + vb[2] / 2), 600, `centred on Bluewatch at ${width}`);
    assert.ok(vb[2] <= fitView(places, { ratio: 0.7, px: width }).box.w + 1e-6);
  }
});

test('one finger moves the map from the opening view, which shows only the places near you', () => {
  installFakeDom();
  const world = worldFor('default');
  const hamlet = (id, x, y) => ({ ...world.places.find(p => !p.here), id, name: id, here: false, x, y });
  const near = Array.from({ length: 12 }, (_, i) => hamlet(`near${i}`, 600 + 60 * Math.cos(i / 2), 440 + 60 * Math.sin(i / 2)));
  world.places = [...world.places, ...near, hamlet('farport', 3000, 2000)];
  const card = mapCard(world, { selected: null }, { openPlace() {} }, { width: 390 });
  const box = card.querySelector('.mapbox');
  const opened = viewBox(card);
  assert.ok(opened[2] < fitView(world.places, { ratio: 0.7, px: 390, all: true }).box.w, 'the opening view is closer than the whole map');
  assert.equal(box.style.touchAction, 'none', 'the map takes the finger');
  box.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', target: box });
  box.dispatch('pointermove', { pointerId: 1, clientX: 60, clientY: 100 });
  box.dispatch('pointerup', { pointerId: 1, pointerType: 'touch' });
  assert.notEqual(viewBox(card)[0], opened[0], 'a one-finger drag pans');
  for (let i = 0; i < 60; i += 1) card.zoom(-1);
  assert.equal(box.style.touchAction, 'pan-y', 'zoomed out to every place, a finger scrolls the page again');
});

test('empty world gives no map; no trip draws no line, and setTrip draws and takes away one', () => {
  installFakeDom();
  assert.equal(make('empty').card, null);
  assert.equal(mapCard({}, {}, {}), null);
  const card = mapCard({ ...worldFor(), trip: null }, { selected: null }, { openPlace() {} });
  assert.equal(card.querySelectorAll('path.trip').length, 0);
  card.setTrip(['bluewatch', 'oldweir']);
  assert.equal(card.querySelectorAll('path.trip').length, 1);
  card.setTrip([]);
  assert.equal(card.querySelectorAll('path.trip').length, 0);
});

test('zoom in and out change the view box within the limits, and reset brings the opening view back', () => {
  installFakeDom();
  const { card } = make('default', undefined, { width: 820 });
  const start = viewBox(card);
  card.zoom(1);
  assert.ok(viewBox(card)[2] < start[2]);
  card.reset();
  assert.deepEqual(viewBox(card), start);
  const limits = zoomLimits(worldFor('default').places);
  for (let i = 0; i < 30; i += 1) card.zoom(1);
  assert.equal(viewBox(card)[2], limits.min);
  for (let i = 0; i < 60; i += 1) card.zoom(-1);
  assert.equal(viewBox(card)[2], limits.max);
});

test('with no place of yours there is no marker', () => {
  installFakeDom();
  const world = worldFor();
  world.places = world.places.map(p => ({ ...p, here: false }));
  assert.equal(mapCard(world, {}, { openPlace() {} }).querySelectorAll('.you').length, 0);
});

test('dragging pans the view and a drag that starts on a place does not', () => {
  installFakeDom();
  const { card } = make('default', undefined, { width: 820 });
  const box = card.querySelector('.mapbox');
  box.dispatch('pointerdown', { pointerId: 9, clientX: 100, clientY: 100, target: box });
  box.dispatch('pointermove', { pointerId: 9, clientX: 60, clientY: 100 });
  box.dispatch('pointerup', { pointerId: 9 });
  const opened = viewBox(card);
  card.zoom(1);
  const start = viewBox(card);
  assert.ok(start[2] < opened[2]);
  box.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, target: box });
  box.dispatch('pointermove', { pointerId: 1, clientX: 90, clientY: 100 });
  box.dispatch('pointerup', { pointerId: 1 });
  assert.notEqual(viewBox(card)[0], start[0]);
  const after = viewBox(card);
  const pin = card.querySelector('[data-pl="auvoth"]');
  pin.dispatch('pointerdown', { pointerId: 2, clientX: 50, clientY: 50 });
  box.dispatch('pointermove', { pointerId: 2, clientX: 10, clientY: 10 });
  assert.deepEqual(viewBox(card), after);
});

test('two-finger pinch zooms and redraws on release', () => {
  installFakeDom();
  const { card } = make('default', undefined, { width: 820 });
  const box = card.querySelector('.mapbox');
  const start = viewBox(card)[2];
  box.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, target: box });
  box.dispatch('pointerdown', { pointerId: 2, clientX: 200, clientY: 100, target: box });
  box.dispatch('pointermove', { pointerId: 2, clientX: 300, clientY: 100 });
  assert.ok(viewBox(card)[2] < start);
  box.dispatch('pointerup', { pointerId: 2 });
  box.dispatch('pointerup', { pointerId: 1 });
  assert.ok(viewBox(card)[2] < start);
});

test('markSelected moves the selected class between places and clears it', () => {
  installFakeDom();
  const { card } = make('default');
  markSelected(card, 'auvoth');
  assert.deepEqual(card.querySelectorAll('.pl.sel').map(g => g.dataset.pl), ['auvoth']);
  markSelected(card, 'hollin');
  assert.deepEqual(card.querySelectorAll('.pl.sel').map(g => g.dataset.pl), ['hollin']);
  markSelected(card, null);
  assert.equal(card.querySelectorAll('.pl.sel').length, 0);
});

test('the fight-open map shows the bridge as where you are', () => {
  installFakeDom();
  const { card } = make('fightOpen');
  assert.ok(card.querySelector('[data-pl="auvoth-bridge"]'));
  assert.equal(card.querySelectorAll('path.trip').length, 1);
});

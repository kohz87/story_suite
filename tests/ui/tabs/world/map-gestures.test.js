// Map gestures on the box: wheel zoom about the pointer (prevented), drag (a finger only when zoomed in), pinch, double tap and double click, and touch-action by zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { h } from '../../../../ui/kit/dom.js';
import { attachMapGestures } from '../../../../ui/tabs/world/map-gestures.js';

const BASE = { x: 0, y: 0, w: 400, h: 200 };
const RECT = { left: 0, top: 0, width: 400, height: 200 };
const BOUNDS = { x: -200, y: -200, w: 800, h: 600 };

// A box with a fixed rect and a fake view: apply() records every view and whether it settled.
function rig() {
  installFakeDom();
  const box = h('div', { class: 'mapbox' });
  box.getBoundingClientRect = () => RECT;
  const log = [];
  let view = { ...BASE };
  const api = {
    view: () => view,
    base: () => BASE,
    limits: () => ({ min: 50, max: 800 }),
    bounds: () => BOUNDS,
    ratio: () => 0.5,
    apply: (vb, settled) => { view = vb; log.push({ vb, settled }); },
  };
  const gestures = attachMapGestures(box, api);
  return { box, gestures, log, get view() { return view; } };
}
const press = (box, id, x, y, extra = {}) => box.dispatch('pointerdown', { pointerId: id, clientX: x, clientY: y, pointerType: 'mouse', target: box, ...extra });
const move = (box, id, x, y) => box.dispatch('pointermove', { pointerId: id, clientX: x, clientY: y });
const release = (box, id, x, y, extra = {}) => box.dispatch('pointerup', { pointerId: id, clientX: x, clientY: y, pointerType: 'mouse', ...extra });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('the box starts with pan-y at the opening zoom and none once zoomed in', () => {
  const r = rig();
  assert.equal(r.box.style.touchAction, 'pan-y');
  r.gestures.zoomBy(0.5);
  assert.equal(r.box.style.touchAction, 'none');
  r.gestures.zoomBy(2);
  r.gestures.zoomBy(2);
  assert.equal(r.box.style.touchAction, 'pan-y', 'back at the opening zoom');
});

test('a wheel zooms about the pointer, prevents the page scroll, and settles after a pause', async () => {
  const r = rig();
  let prevented = false;
  const before = { x: 0.25 * BASE.w, y: 0.75 * BASE.h };
  r.box.dispatch('wheel', { deltaY: -100, deltaMode: 0, ctrlKey: false, clientX: 100, clientY: 150, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.ok(r.view.w < BASE.w, 'zoomed in');
  assert.ok(Math.abs(r.view.x + 0.25 * r.view.w - before.x) < 1e-9, 'the map point under the pointer stays put');
  assert.equal(r.log.at(-1).settled, false);
  await wait(160);
  assert.equal(r.log.at(-1).settled, true);
  assert.equal(r.box.style.touchAction, 'none');
});

test('a drag pans only a zoomed-in map, and a drag that starts on a place does not', () => {
  const r = rig();
  press(r.box, 1, 200, 100, { pointerType: 'touch' });
  move(r.box, 1, 150, 100);
  release(r.box, 1, 150, 100, { pointerType: 'touch' });
  assert.deepEqual(r.view, BASE, 'the opening zoom does not pan under a finger');
  r.gestures.zoomBy(0.5);
  const zoomed = { ...r.view };
  press(r.box, 2, 200, 100);
  move(r.box, 2, 150, 100);
  assert.equal(r.view.x, zoomed.x + 50 * (zoomed.w / 400), 'follows the finger');
  release(r.box, 2, 150, 100);
  const onPlace = r.view;
  const pin = h('g', { 'data-pl': 'auvoth' });
  r.box.append(pin);
  press(r.box, 3, 10, 10, { target: pin });
  move(r.box, 3, 60, 10);
  release(r.box, 3, 60, 10);
  assert.deepEqual(r.view, onPlace);
});

test('pinching with two fingers zooms in as they spread, then redraws on release', () => {
  const r = rig();
  press(r.box, 1, 150, 100, { pointerType: 'touch' });
  press(r.box, 2, 250, 100, { pointerType: 'touch' });
  move(r.box, 2, 350, 100);
  assert.ok(r.view.w < BASE.w);
  assert.equal(r.log.at(-1).settled, false);
  release(r.box, 2, 350, 100, { pointerType: 'touch' });
  assert.equal(r.log.at(-1).settled, true);
  release(r.box, 1, 150, 100, { pointerType: 'touch' });
});

test('a double click zooms in one step at the pointer, and a touch double tap does too', () => {
  const r = rig();
  r.box.dispatch('dblclick', { clientX: 300, clientY: 50, target: r.box });
  assert.equal(r.view.w, BASE.w * 0.75);
  const fx = 300 / 400;
  assert.ok(Math.abs(r.view.x + fx * r.view.w - fx * BASE.w) < 1e-9);
  const s = rig();
  press(s.box, 1, 100, 100, { pointerType: 'touch' });
  release(s.box, 1, 100, 100, { pointerType: 'touch', timeStamp: 1000 });
  assert.equal(s.view.w, BASE.w, 'a single tap does nothing');
  press(s.box, 2, 104, 102, { pointerType: 'touch', timeStamp: 1100 });
  release(s.box, 2, 104, 102, { pointerType: 'touch', timeStamp: 1150 });
  assert.equal(s.view.w, BASE.w * 0.75);
});

test('a touch double tap does not also zoom through the dblclick that follows it', () => {
  const r = rig();
  press(r.box, 1, 100, 100, { pointerType: 'touch' });
  release(r.box, 1, 100, 100, { pointerType: 'touch', timeStamp: 1000 });
  press(r.box, 2, 100, 100, { pointerType: 'touch', timeStamp: 1100 });
  release(r.box, 2, 100, 100, { pointerType: 'touch', timeStamp: 1150 });
  const once = r.view.w;
  r.box.dispatch('dblclick', { clientX: 100, clientY: 100, target: r.box });
  assert.equal(r.view.w, once);
});

test('zoomBy clamps to the zoom limits and to the map bounds', () => {
  const r = rig();
  r.gestures.zoomBy(0.001);
  assert.equal(r.view.w, 50);
  r.gestures.zoomBy(100, 0, 0);
  assert.equal(r.view.w, 800);
  assert.ok(r.view.x >= BOUNDS.x && r.view.x + r.view.w <= BOUNDS.x + BOUNDS.w);
});

test('a mouse drag pans at the opening zoom, where a one-finger touch drag does not', () => {
  const r = rig();
  press(r.box, 1, 200, 100);
  move(r.box, 1, 150, 100);
  release(r.box, 1, 150, 100);
  assert.equal(r.view.x, 50, 'the mouse pans');
  const t = rig();
  press(t.box, 1, 200, 100, { pointerType: 'touch' });
  move(t.box, 1, 150, 100);
  release(t.box, 1, 150, 100, { pointerType: 'touch' });
  assert.deepEqual(t.view, BASE);
});

test('a pinch whose second finger is lost off the box leaves no ghost: the next one-finger drag pans', () => {
  const r = rig();
  press(r.box, 1, 150, 100, { pointerType: 'touch' });
  press(r.box, 2, 250, 100, { pointerType: 'touch' });
  move(r.box, 2, 350, 100);
  release(r.box, 1, 150, 100, { pointerType: 'touch' });
  r.box.dispatch('lostpointercapture', { pointerId: 2, pointerType: 'touch' });   // its pointerup never reached the box
  const zoomed = { ...r.view };
  assert.ok(zoomed.w < BASE.w);
  press(r.box, 3, 200, 100, { pointerType: 'touch' });
  move(r.box, 3, 150, 100);
  assert.equal(r.view.w, zoomed.w, 'panned, not pinched');
  assert.equal(r.view.x, zoomed.x + 50 * (zoomed.w / 400));
});

test('every finger that lands in a pinch is captured on the box, a third one too', () => {
  const r = rig();
  const captured = [];
  r.box.setPointerCapture = id => captured.push(id);
  for (const [id, x] of [[1, 100], [2, 200], [3, 300]]) press(r.box, id, x, 100, { pointerType: 'touch' });
  assert.ok(captured.includes(1) && captured.includes(2) && captured.includes(3));
});

test('a touch with two or more fingers is not left to the browser to scroll; one finger is', () => {
  const r = rig();
  for (const type of ['touchstart', 'touchmove']) {
    let two = false, one = false;
    r.box.dispatch(type, { touches: [{}, {}], preventDefault() { two = true; } });
    r.box.dispatch(type, { touches: [{}], preventDefault() { one = true; } });
    assert.equal(two, true, `${type} with two touches is prevented`);
    assert.equal(one, false, `${type} with one touch is not`);
  }
});

// Attaches the map's gestures to its box: wheel and trackpad zoom about the pointer, a two-finger pinch, drag to pan (a finger only while some place is out of view), and a two-finger touch never scrolls the page, and double click or double tap to zoom in one step.
import { clampPan, dragView, isZoomed } from './map-pan.js';
import { wheelFactor, zoomView } from './map-zoom.js';
import { pinchReading, pinchView } from './map-pinch.js';
import { isDoubleTap } from './map-tap.js';

const NO_GESTURE = '[data-pl], .offmap, .pn';   // a press on a place, a count chip or a name is a tap for that, not for the map
const SETTLE_MS = 120;   // a run of wheel events redraws the labels once it has stopped this long
const TAP_ZOOM = 0.75;   // one step in for a double click or double tap
const DRAG_PX = 4;       // a press that moves less than this is a tap, not a drag
const clamp01 = v => Math.min(1, Math.max(0, v));

/**
 * api: view() → the current view box; base() → the view that shows every place; limits() → { min, max } view widths; bounds() → the map's area { x, y, w, h };
 * ratio() → the box's height/width; follow(prev, next, from, to, hold) → the zoomed view `next` kept on what is drawn under the pointer (optional, map-hold.js); apply(vb, settled) → show vb, redrawing the labels when settled (false while a gesture runs).
 * Returns { zoomBy(widthFactor, fx, fy, hold), sync() }: zoomBy zooms about the given fraction of the box (default the centre), through the same
 * clamps as the gestures, for the zoom buttons (hold: the place nearest to it keeps its spot on the screen); sync() sets the touch behaviour after the view changed some other way (reset, a redraw).
 * Touch: the box allows only vertical page scrolls while the whole map shows, and takes all touch while it is zoomed in past that
 * (the opening view on where you are usually is, so one finger moves the map from the start).
 */
export function attachMapGestures(box, api) {
  const rect = () => box.getBoundingClientRect?.() ?? { left: 0, top: 0, width: box.clientWidth, height: box.clientHeight };
  const anchorOf = e => {
    const r = rect();
    return { fx: clamp01((e.clientX - r.left) / (r.width || 1)), fy: clamp01((e.clientY - r.top) / (r.height || 1)) };
  };
  const sync = () => { box.style.touchAction = isZoomed(api.view(), api.base()) ? 'none' : 'pan-y'; };
  const follow = api.follow ?? ((prev, next) => next);
  const zoomed = (factor, fx, fy, hold = false) => {
    const next = zoomView(api.view(), factor, { limits: api.limits(), ratio: api.ratio(), fx, fy });
    return clampPan(follow(api.view(), next, { fx, fy }, { fx, fy }, hold), api.bounds());
  };
  const zoomBy = (widthFactor, fx = 0.5, fy = 0.5, hold = false) => {
    api.apply(zoomed(widthFactor, fx, fy, hold), true);
    sync();
  };

  let settle = null;
  box.addEventListener('wheel', e => {
    e.preventDefault();
    const { fx, fy } = anchorOf(e);
    const factor = wheelFactor(e.deltaY, { deltaMode: e.deltaMode, ctrlKey: e.ctrlKey });
    api.apply(zoomed(factor, fx, fy), false);
    sync();
    clearTimeout(settle);
    settle = setTimeout(() => { settle = null; api.apply(api.view(), true); }, SETTLE_MS);
  }, { passive: false });

  const pointers = new Map();   // pointer id → { x, y } while it is down
  let drag = null;              // { id, x, y, start (the view when pressed), moved, touch }
  let pinch = null;             // { vb, dist, fx, fy } from pinchReading when the second finger landed
  let lastTap = null;           // the last single touch tap, for a double tap
  let lastType = null;          // the pointer type of the last release (a touch double tap also comes as dblclick on some browsers)
  box.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      drag = null;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { vb: api.view(), ...pinchReading(a, b, rect()) };
      }
      for (const id of pointers.keys()) box.setPointerCapture?.(id);   // every finger ends on the box, so a redraw cannot orphan one
      return;
    }
    if (pointers.size !== 1 || e.target?.closest?.(NO_GESTURE)) { drag = null; return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: api.view(), moved: false, touch: e.pointerType === 'touch' };
    box.setPointerCapture?.(e.pointerId);
  });
  box.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const now = pinchReading(a, b, rect());
      const next = pinchView(pinch, now, { limits: api.limits(), ratio: api.ratio() });
      api.apply(clampPan(follow(pinch.vb, next, pinch, now), api.bounds()), false);
      sync();
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PX) drag.moved = true;
    if (drag.touch && !isZoomed(drag.start, api.base())) return;   // a finger on the whole map scrolls the page; a mouse has no page scroll to protect
    api.apply(dragView(drag.start, e.clientX - drag.x, e.clientY - drag.y, rect().width, api.bounds()), false);
    sync();
  });
  const release = e => {
    pointers.delete(e.pointerId);
    lastType = e.pointerType ?? null;
    if (pinch && pointers.size < 2) {
      pinch = null;
      api.apply(api.view(), true);
      sync();
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (d.moved) {
      api.apply(api.view(), true);
      return;
    }
    if (e.type !== 'pointerup' || !d.touch) return;
    const tap = { t: e.timeStamp ?? Date.now(), x: e.clientX, y: e.clientY };
    if (isDoubleTap(lastTap, tap)) {
      lastTap = null;
      const { fx, fy } = anchorOf(e);
      zoomBy(TAP_ZOOM, fx, fy);
    } else {
      lastTap = tap;
    }
  };
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);
  box.addEventListener('lostpointercapture', e => { if (pointers.has(e.pointerId)) release(e); });   // a finger lost off the box must not stay as a ghost
  const twoTouches = e => { if ((e.touches?.length ?? 0) >= 2) e.preventDefault(); };   // the browser must not turn a two-finger pinch into a page scroll
  box.addEventListener('touchstart', twoTouches, { passive: false });
  box.addEventListener('touchmove', twoTouches, { passive: false });
  box.addEventListener('dblclick', e => {
    if (e.target?.closest?.(NO_GESTURE) || lastType === 'touch') return;
    const { fx, fy } = anchorOf(e);
    zoomBy(TAP_ZOOM, fx, fy);
  });
  sync();
  return { zoomBy, sync };
}

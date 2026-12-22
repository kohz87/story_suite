// What lies over the map's corners: the box of the "You are here" label at the foot, which names and dots keep clear of, and the small scale bar, shown once the view is true to scale.
import { h } from '../../kit/dom.js';

const BAR_PX = 100;        // the bar is at most this long
const LETTER_PX = 7.6;     // a letter of the label, when it cannot be measured
const NICE = [5, 2, 1];

/** The px box { x, y, w, h } of the label over the foot of the map `box`, or null when there is none. */
export function footBox(box, W, H) {
  const label = box.closest?.('.world-map')?.querySelector?.('.world-you');
  if (!label) return null;
  const a = label.getBoundingClientRect?.(), b = box.getBoundingClientRect?.();
  if (a?.width && b?.width) return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  const w = Math.min(W - 16, label.textContent.length * LETTER_PX + 18);
  return { x: 8, y: H - 33, w, h: 25 };
}

/** The scale for `kmPerPx`: the longest round length that fits, { px, text: "500 m" or "2 km" }. */
export function scaleLength(kmPerPx) {
  const most = BAR_PX * kmPerPx * 1000;
  const ten = 10 ** Math.floor(Math.log10(most));
  const metres = NICE.find(n => n * ten <= most * (1 + 1e-9)) * ten;
  return { px: metres / 1000 / kmPerPx, text: metres >= 1000 ? `${metres / 1000} km` : `${metres} m` };
}

/**
 * The scale bar { el, box: its px box } for the layout `lay` in view `vb` at `scale` px per unit, or null: no scale is known, no town is spread out at its true size yet, or something in view is not where it truly lies.
 */
export function scaleBar(lay, vb, scale, kmPerUnit) {
  if (!(kmPerUnit > 0) || !lay.toScale) return null;
  const seen = p => p.x >= vb.x && p.x <= vb.x + vb.w && p.y >= vb.y && p.y <= vb.y + vb.h;
  if (lay.shown.some(p => lay.off.has(p.id) && !p.guess && seen(p))) return null;
  const { px, text } = scaleLength(kmPerUnit / scale);
  const el = h('div', { class: 'mapscale', role: 'img', 'aria-label': `Scale: this bar is ${text}` }, h('span', null, text), h('i', { style: { width: `${px}px` } }));
  return { el, box: { x: 0, y: 0, w: px + 20, h: 34 } };
}

// Builds the Here carousel: a snap-scrolled track with arrows when wide, one dot per page, no scroll bar, and jumpTo(personId) for a face elsewhere.
import { h } from '../../kit/dom.js';

const GAP = 10;   // px between cards (ui/css/here.css)
const SNUG = 8;   // a page this close to the end of the scroll is the end

/** Builds the carousel over `cards` (elements with a dataset.personId); returns { el, jumpTo(personId) → boolean, step(dir) → page }. */
export function carousel(cards = [], { label = 'People here' } = {}) {
  const track = h('div', { class: 'here-track', role: 'list', 'aria-label': label });
  track.append(...cards.map(card => h('div', { class: 'here-slot', role: 'listitem' }, card)));
  const dots = h('div', { class: 'here-dots', 'aria-hidden': 'true' });
  const slots = () => [...track.children];
  // How far the track must scroll to put card `i` first: from the laid-out slots, else from a slot's width and the gap.
  const offsetOf = i => {
    const [first, second] = slots();
    const laid = (second?.offsetLeft ?? 0) - (first?.offsetLeft ?? 0);
    const pitch = laid > 0 ? laid : (first?.offsetWidth || first?.clientWidth || 1) + GAP;
    return i * pitch;
  };
  // The scroll positions there are to page between: the card starts short of the end, then the end. Before the track is laid out, one per card.
  const pages = () => {
    const all = cards.map((_, i) => offsetOf(i));
    if (!track.clientWidth) return all;
    const max = (track.scrollWidth || 0) - track.clientWidth;
    return max <= 1 ? [0] : [...all.filter(at => at < max - SNUG), max];
  };
  const nearest = (stops, at) => stops.reduce((best, stop, i) => (Math.abs(stop - at) < Math.abs(stops[best] - at) ? i : best), 0);
  // The page the reader is on: set by arrows and jumps, and read back from the scroll position when the reader swipes.
  let page = 0;
  const prev = h('button', { type: 'button', class: 'here-arr l', 'aria-label': 'Previous person', onClick: () => step(-1) }, '‹');
  const next = h('button', { type: 'button', class: 'here-arr r', 'aria-label': 'Next person', onClick: () => step(1) }, '›');
  const el = h('div', { class: 'here-carousel', dataset: { count: String(cards.length) } }, prev, track, next, dots);
  // One dot per page; with nothing to page to, the dots and arrows go (ui/css/here.css).
  const mark = (stops = pages()) => {
    if (dots.children.length !== stops.length) dots.replaceChildren(...stops.map(() => h('span', null)));
    page = Math.min(page, Math.max(0, stops.length - 1));
    [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === page));
    el.dataset.paged = String(stops.length > 1);
  };
  const onScroll = () => {
    const stops = pages();
    page = nearest(stops, track.scrollLeft || 0);
    mark(stops);
  };
  // Only the track scrolls (scrollIntoView would move the chat round it too).
  const place = (index, stops) => {
    page = index;
    if (track.scrollTo) track.scrollTo({ left: stops[index], behavior: 'smooth' });
    else track.scrollLeft = stops[index];
    mark(stops);
  };
  function step(dir) {
    const stops = pages();
    const target = Math.min(stops.length - 1, Math.max(0, page + dir));
    if (stops.length) place(target, stops);
    return target;
  }
  const jumpTo = personId => {
    const index = cards.findIndex(card => card.dataset?.personId === personId);
    if (index < 0) return false;
    const stops = pages();
    place(nearest(stops, offsetOf(index)), stops);
    return true;
  };
  track.addEventListener('scroll', onScroll);
  // The width is only known once the track is in the page, and changes with the window.
  if (typeof globalThis.ResizeObserver === 'function') new globalThis.ResizeObserver(() => onScroll()).observe(track);
  mark();
  return { el, jumpTo, step };
}

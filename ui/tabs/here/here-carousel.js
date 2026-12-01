// Builds the Here carousel: a snap-scrolled track with arrows on desktop, dots for the page, no scroll bar, and jumpTo(personId) for a face elsewhere.
import { h } from '../../kit/dom.js';

/** Builds the carousel over `cards` (elements with a dataset.personId); returns { el, jumpTo(personId) → boolean, step(dir) }. */
export function carousel(cards = [], { label = 'People here' } = {}) {
  const track = h('div', { class: 'here-track', role: 'list', 'aria-label': label });
  track.append(...cards.map(card => h('div', { class: 'here-slot', role: 'listitem' }, card)));
  const dots = h('div', { class: 'here-dots', 'aria-hidden': 'true' }, cards.map(() => h('span', null)));
  const slots = () => [...track.children];
  // The page the reader is on: set by arrows and jumps, and read back from the scroll position when the reader swipes.
  let page = 0;
  const mark = () => {
    [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === page));
  };
  const onScroll = () => {
    const first = slots()[0];
    const width = first?.offsetWidth || first?.clientWidth || 1;
    page = Math.min(cards.length - 1, Math.max(0, Math.round((track.scrollLeft || 0) / width)));
    mark();
  };
  const place = (index, smooth) => {
    const slot = slots()[index];
    if (!slot) return;
    page = index;
    if (smooth && slot.scrollIntoView) slot.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    else if (track.scrollTo) track.scrollTo({ left: slot.offsetLeft ?? 0, behavior: 'smooth' });
    else track.scrollLeft = slot.offsetLeft ?? 0;
    mark();
  };
  const step = dir => {
    const target = Math.min(cards.length - 1, Math.max(0, page + dir));
    place(target, false);
    return target;
  };
  const jumpTo = personId => {
    const index = cards.findIndex(card => card.dataset?.personId === personId);
    if (index < 0) return false;
    place(index, true);
    return true;
  };
  track.addEventListener('scroll', onScroll);
  const prev = h('button', { type: 'button', class: 'here-arr l', 'aria-label': 'Previous person', onClick: () => step(-1) }, '‹');
  const next = h('button', { type: 'button', class: 'here-arr r', 'aria-label': 'Next person', onClick: () => step(1) }, '›');
  const el = h('div', { class: 'here-carousel', dataset: { count: String(cards.length) } }, prev, track, next, dots);
  mark();
  return { el, jumpTo, step };
}

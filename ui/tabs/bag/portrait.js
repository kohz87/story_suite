// Builds a round portrait for the Bag's pickers: a background image when the value looks like a path or data URL, else the initial.
import { h } from '../../kit/dom.js';
import { isSafePortraitUrl } from '../../kit/safe-url.js';

/** The round portrait of `member` ({ name, shownName?, portrait? }), wearing `className`. */
export function portraitEl(member, className) {
  const src = member.portrait;
  const style = isSafePortraitUrl(src) ? { 'background-image': `url("${src}")` } : null;
  return h('span', { class: className, style, dataset: { portrait: src ?? null }, 'aria-hidden': 'true' }, style ? null : (member.shownName ?? member.name).slice(0, 1));
}

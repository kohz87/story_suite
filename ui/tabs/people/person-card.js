// The round portrait disc (the initial when there is no picture): the dossier, its library and its map draw it.
import { h } from '../../kit/dom.js';
import { isSafePortraitUrl } from '../../kit/safe-url.js';

const TITLES = /^(Sister|Captain|Old) /;

/** First letter of the name without a title (Sister, Captain, Old), shown when there is no portrait. */
export function initialOf(person) {
  return String(person?.name ?? '?').replace(TITLES, '').slice(0, 1);
}

/** Builds the round portrait: a background image for a safe URL, otherwise the initial. */
export function portraitDisc(person, className = 'ph') {
  const src = person.portrait;
  const style = isSafePortraitUrl(src) ? { 'background-image': `url("${src}")` } : null;
  return h('span', { class: className, style, dataset: { portrait: src ?? null } }, style ? null : initialOf(person));
}

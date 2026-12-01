// Builds one portrait card for the People grid: the portrait (or the first letter of the name), the name, the role or place, and a state line.
import { h } from '../../kit/dom.js';
import { isSafePortraitUrl } from '../../kit/safe-url.js';

// The state line's colour class (pc-good, pc-great, pc-soft) and its words.
const STATE = Object.freeze({ here: ['good', 'here'], 'with-you': ['great', 'with you'], elsewhere: ['soft', 'elsewhere'] });
const TITLES = /^(Sister|Captain|Old) /;

/** The first letter of the name without a title (Sister, Captain, Old). */
export function initialOf(name) {
  return String(name ?? '?').replace(TITLES, '').slice(0, 1);
}

/** Builds the card (a button: a tap opens the dossier); onOpen(person) runs on the tap. */
export function portraitCard(person, { onOpen = null } = {}) {
  const src = person.portrait;
  const safe = isSafePortraitUrl(src);
  const [tone, words] = STATE[person.state] ?? STATE.elsewhere;
  const art = h('span', { class: 'pc-art', style: safe ? { 'background-image': `url("${src}")` } : null, dataset: { portrait: safe ? 'true' : 'none' } },
    safe ? null : h('span', { class: 'pc-ini', 'aria-hidden': 'true' }, initialOf(person.name)));
  return h('button', {
    type: 'button', class: 'pc', dataset: { personId: person.id, state: person.state }, onClick: () => onOpen?.(person),
  }, art, h('span', { class: 'pc-cap' },
    h('b', null, person.name),
    h('small', null, person.role || person.where || ''),
    h('em', { class: `pc-${tone}` }, words)));
}

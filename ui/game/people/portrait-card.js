// Builds one portrait card for the People grid: the portrait (or the first letter of the name), a star for a followed person, the name, the role and a state line.
import { h } from '../../kit/dom.js';
import { isSafePortraitUrl } from '../../kit/safe-url.js';

const TITLES = /^(Sister|Captain|Old) /;

/** The first letter of the name without a title (Sister, Captain, Old). */
export function initialOf(name) {
  return String(name ?? '?').replace(TITLES, '').slice(0, 1);
}

// The state line: its colour class and words (someone elsewhere is told by where they are).
function stateOf(person) {
  if (person.state === 'with-you') return ['great', 'With you'];
  if (person.state === 'here') return ['good', 'Here'];
  if (person.state === 'deceased') return ['soft', 'Dead'];
  return ['soft', person.where || person.lastPlace || 'Elsewhere'];
}

/** Builds the card (a button: a tap opens the dossier); onOpen(person) runs on the tap. */
export function portraitCard(person, { onOpen = null } = {}) {
  const src = person.portrait;
  const safe = isSafePortraitUrl(src);
  const [tone, words] = stateOf(person);
  const art = h('span', { class: 'pc-art', style: safe ? { 'background-image': `url("${src}")` } : null, dataset: { portrait: safe ? 'true' : 'none' } },
    safe ? null : h('span', { class: 'pc-ini', 'aria-hidden': 'true' }, initialOf(person.name)));
  return h('button', {
    type: 'button', class: 'pc', dataset: { personId: person.personId, state: person.state }, onClick: () => onOpen?.(person),
  }, art, person.followed ? h('span', { class: 'pc-star', role: 'img', 'aria-label': 'Followed' }, '★') : null,
  h('span', { class: 'pc-cap' },
    h('b', null, person.name),
    h('small', null, person.role || ''),
    h('em', { class: `pc-${tone}` }, `● ${words}`)));
}

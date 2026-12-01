// Builds the row of small face buttons for a reply card's top row; a tap calls onPick(personId) (the Here tab jumps to that card).
import { h } from '../../kit/dom.js';
import { portraitDisc } from '../people/person-card.js';

/** Face buttons for `people` (ids and names from the people view-model). onPick receives the person id; the tap does not reach the card around it. */
export function faceStrip(people = [], onPick = () => {}) {
  return h('div', { class: 'here-faces', role: 'group', 'aria-label': 'People here' }, (Array.isArray(people) ? people : []).map(person => h('button', {
    type: 'button',
    class: 'here-face',
    title: person.name,
    'aria-label': person.name,
    dataset: { personId: person.personId },
    onClick: e => { e?.stopPropagation?.(); onPick(person.personId); },
  }, portraitDisc(person, 'here-fp'))));
}

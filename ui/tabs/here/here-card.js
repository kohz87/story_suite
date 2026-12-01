// Builds one person's Here card: the portrait with conditions over its foot, the name on a strong fade, the inner thought below; a tap opens the dossier.
import { h } from '../../kit/dom.js';
import { portraitDisc } from '../people/person-card.js';
import { tagBadges } from './here-tags.js';
import { conditionTags } from '../../select/here-tags.js';

/**
 * One Here card for a person from orderHere (`travelling`, `arrived` flags, `tags`, `thought`). ctx = { openPerson(id) }.
 * The card is a div with a role of button; its tags' "+N" stops the tap, so it never opens the dossier.
 */
export function hereCard(person, ctx = {}) {
  const open = () => (ctx.openPerson ? ctx.openPerson(person.personId) : ctx.go?.('people', { personId: person.personId }));
  const classes = ['here-card', person.travelling ? 'travel' : null, person.arrived ? 'arrived' : null, person.thought ? null : 'bare'].filter(Boolean);
  return h('div', {
    class: classes,
    role: 'button',
    tabindex: '0',
    'aria-label': person.name,
    dataset: { personId: person.personId, travelling: String(person.travelling === true), arrived: String(person.arrived === true) },
    onClick: open,
    onKeydown: e => { if (e?.key === 'Enter' || e?.key === ' ') open(); },
  },
  h('div', { class: 'here-ph' },
    portraitDisc(person, 'here-pic'),
    person.arrived ? h('span', { class: 'here-new' }, 'just arrived') : null,
    h('div', { class: 'here-ov' },
      h('b', null, person.name),
      tagBadges(conditionTags(person.tags))),
  ),
  person.thought ? h('i', { class: 'here-thought' }, `“${person.thought}”`) : null);
}

// The Set start window's Places list: the world's places grouped by region; a tap gives the word that names that place on the place line.

import { h } from '../../kit/dom.js';
import { findStartPlace } from '../../../core/start-line-parts/place.js';

// How the place line names `place`: its name, or its id when the name also fits another place.
const wordOf = (place, inputs) => [place.name, place.slug, place.id].find(word => findStartPlace(word, inputs).place === place) ?? place.name;

// `[{ title, places }]`: the regions in the pack's order, each with its places; places of no known region last.
function groups({ world, places = [], regions = [] }) {
  const own = places.filter(place => place.pack === world);
  const named = regions.filter(region => region.pack === undefined || region.pack === world)
    .map(region => ({ title: region.name, places: own.filter(place => place.region === region.id) }));
  const placed = new Set(named.flatMap(group => group.places));
  const rest = own.filter(place => !placed.has(place));
  return [...named, { title: 'Elsewhere', places: rest }].filter(group => group.places.length);
}

/** → the list element, hidden until its caller shows it; `onPick(word)` for a tapped place. */
export function startPlaces(inputs, onPick) {
  return h('div', { class: 'ss-places', hidden: true, role: 'group', 'aria-label': 'Places' }, groups(inputs).map(group => h(
    'div', { class: 'ss-region' },
    h('b', null, group.title),
    h('span', { class: 'bt-chips' }, group.places.map(place => h('button', { type: 'button', class: 'bt-chip', onClick: () => onPick(wordOf(place, inputs)) }, place.name))),
  )));
}

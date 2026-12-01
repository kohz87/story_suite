// Builds the Route box: From | time ⟶ | To, the travel-type chips, and the centred via line. Calculation only: a chip re-reads the route, nothing is sent to the story.
import { h } from '../../kit/dom.js';
import { segmented } from '../../kit/controls.js';
import { TRAVEL_TYPES } from '../../select/world-route.js';

function end(label, name, id, onOpenPlace) {
  return h('div', { class: 'world-end' }, h('small', null, label),
    id && onOpenPlace ? h('button', { type: 'button', class: 'world-place', dataset: { place: id }, onClick: () => onOpenPlace(id) }, name) : h('b', null, name));
}

/** Builds the Route box from routeView's output; null without a route. ctx = { travel, onTravel(type), onOpenPlace(id) }. */
export function routeBox(route, { travel = null, onTravel = () => {}, onOpenPlace = null } = {}) {
  if (!route) return null;
  const current = TRAVEL_TYPES.includes(travel) ? travel : route.travel;
  return h('section', { class: 'world-route card glass', dataset: { card: 'route' } },
    h('div', { class: 'ch' }, h('h3', null, 'Route')),
    h('div', { class: 'world-rt' },
      end('From', route.from, route.fromId, onOpenPlace),
      h('div', { class: 'world-mid' }, h('b', null, route.time), h('span', { 'aria-hidden': 'true' }, '⟶')),
      end('To', route.to, route.toId, onOpenPlace)),
    segmented({
      items: TRAVEL_TYPES.map(type => [type, type]),
      value: current,
      label: 'Travel type',
      className: 'world-travel',
      onChange: type => onTravel(type),
    }),
    route.via ? h('p', { class: 'world-via' }, route.via) : null);
}

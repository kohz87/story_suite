// Builds the Route box: From | time ⟶ | To, the travel-type chips and the centred via line. A calculation only: a chip shows that type's answer, nothing is sent to the story.
import { h } from '../../kit/dom.js';
import { segmented } from '../../kit/controls.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';
import { TRAVEL_TYPES } from '../../select/world-route.js';

function end(label, name, id, onOpenPlace) {
  return h('div', { class: 'world-end' }, h('small', null, label),
    id && onOpenPlace ? h('button', { type: 'button', class: 'world-place', dataset: { place: id }, onClick: () => onOpenPlace(id) }, name) : h('b', null, name));
}

/** Builds the box from routeBetween's answer; null without a route. ctx = { travel (the chip chosen before), onTravel(type), onOpenPlace(id), prefs }. */
export function routeBox(route, { travel = null, onTravel = () => {}, onOpenPlace = null, prefs = null } = {}) {
  if (!route) return null;
  const current = TRAVEL_TYPES.includes(travel) ? travel : TRAVEL_TYPES[0];
  const time = h('b', null, '');
  const via = h('p', { class: 'world-via' }, '');
  const show = type => {
    time.textContent = route.modes?.[type]?.time ?? '';
    via.textContent = route.modes?.[type]?.via ?? '';
  };
  show(current);
  const box = foldBlock({
    title: 'Route',
    key: 'route',
    ...savedFold(prefs, 'world.fold.route'),
    body: [
      h('div', { class: 'world-rt' },
        end('From', route.from, route.fromId, onOpenPlace),
        h('div', { class: 'world-mid' }, time, h('span', { 'aria-hidden': 'true' }, '⟶')),
        end('To', route.to, route.toId, onOpenPlace)),
      segmented({
        items: TRAVEL_TYPES.map(type => [type, type]),
        value: current,
        label: 'Travel type',
        className: 'world-travel',
        onChange: type => { show(type); onTravel(type); },
      }),
      via,
    ],
  });
  box.classList.add('world-route');
  return box;
}

// Composes the World tab body: the full-width map frame over the Route, Here and now and Nearby boxes; the map itself comes from the caller.
import { h } from '../../kit/dom.js';
import { mapFrame } from './world-map-frame.js';
import { routeBox } from './route-box.js';
import { nowBlock } from './now-block.js';
import { nearbyBlock } from './nearby-list.js';
import { youHere } from '../../select/world-nearby.js';
import { nowLines } from '../../select/world-now.js';

const list = value => (Array.isArray(value) ? value : []);

/**
 * World body from `vm` = { places, unmapped?, route?, nearby?, conditions? }. ctx = { map: the map card element, prefs, travel, onTravel(type), onZoom(dir), onReset(), onExpand(),
 * openPlace(id) }. Empty boxes are left out; wide, Route and Nearby stand beside Here and now. The element has setRoute(route) to show another destination.
 */
export function worldView(vm = {}, ctx = {}) {
  const here = youHere(list(vm.places)) ?? youHere(list(vm.unmapped));
  const frame = mapFrame(ctx.map ?? h('div', { class: 'world-map-empty' }, 'No map yet.'), {
    youLabel: here ? `You are here · ${here.name}` : null,
    onZoom: ctx.onZoom,
    onReset: ctx.onReset,
    onExpand: ctx.onExpand,
  });
  const routeSlot = h('div', { class: 'world-route-slot' });
  // The chip chosen last: a Route box built again for another place keeps it.
  let travel = ctx.travel;
  const onTravel = type => { travel = type; ctx.onTravel?.(type); };
  const setRoute = route => {
    const box = routeBox(route, { travel, onTravel, onOpenPlace: ctx.openPlace, prefs: ctx.prefs });
    routeSlot.replaceChildren(...(box ? [box] : []));
  };
  setRoute(vm.route ?? null);
  const boxes = h('div', { class: 'world-boxes' },
    h('div', { class: 'world-col' }, routeSlot, nearbyBlock(list(vm.nearby), { onOpen: ctx.openPlace, prefs: ctx.prefs })),
    h('div', { class: 'world-col' }, nowBlock(nowLines(vm.conditions), { prefs: ctx.prefs })));
  const root = h('section', { class: 'world-view' }, frame, boxes);
  root.setRoute = setRoute;
  root.mapFrame = frame;
  root.routeSlot = routeSlot;
  return root;
}

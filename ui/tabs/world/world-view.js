// Composes the World tab body: the full-width map frame over the Route box, Here and now and Nearby; the map card itself comes from the caller.
import { h } from '../../kit/dom.js';
import { mapFrame } from './world-map-frame.js';
import { routeBox } from './route-box.js';
import { nowBlock } from './now-block.js';
import { nearbyBlock } from './nearby-list.js';
import { routeView } from '../../select/world-route.js';
import { nearestPlaces, youHere } from '../../select/world-nearby.js';
import { nowLines } from '../../select/world-now.js';

const list = value => (Array.isArray(value) ? value : []);

/**
 * World body from `vm` = { places, trip, conditions, now? (lines), nearby? (rows with times) }. ctx = { map: the map card element, travel, onTravel(type),
 * onZoom(dir), onReset(), openPlace(id) }. Returns the section; empty boxes are left out.
 */
export function worldView(vm = {}, ctx = {}) {
  const places = list(vm.places);
  const names = new Map(places.map(p => [p.id, p.name]));
  const here = youHere(places);
  const near = Array.isArray(vm.nearby) ? vm.nearby : nearestPlaces(places, here?.id ?? null, 3);
  const frame = mapFrame(ctx.map ?? h('div', { class: 'world-map-empty' }, 'No map yet.'), {
    youLabel: here ? `You are here · ${here.name}` : null,
    onZoom: ctx.onZoom,
    onReset: ctx.onReset,
  });
  const route = routeBox(routeView(vm.trip, names), { travel: ctx.travel ?? null, onTravel: ctx.onTravel, onOpenPlace: ctx.openPlace });
  return h('section', { class: 'world-view', dataset: { tab: 'world' } },
    frame,
    route,
    nowBlock(nowLines(vm.conditions, vm.now ?? null)),
    nearbyBlock(near, ctx.openPlace));
}

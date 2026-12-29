// Composes the World tab: the map over the Route, Here and now and Nearby boxes, the place sheet, and the destination and travel type the reader picked.
import { h } from '../../kit/dom.js';
import { mapCard, markSelected } from './map.js';
import { placeSheet, whereOutside } from './place-sheet.js';
import { openMapWindow } from './map-window.js';
import { worldView } from './world-view.js';
import { groupPlaces } from './map-groups.js';

// The destination and travel type stay chosen when the tab is built again (a reply came in); nothing of it is stored with the story.
const chosen = new WeakMap();   // keyed by the port, so each suite keeps its own
const windows = new WeakMap();   // the open map window per port: a World tab built again closes it first
const list = value => (Array.isArray(value) ? value : []);

/** Builds the World tab from a `world` view-model; ctx = { rpg, width, port, prefs, go(tab, args), edit(target), back }. */
export function worldTab(world = {}, ctx = {}) {
  const data = {
    places: list(world.places), routes: list(world.routes), trip: world.trip ?? null,
    terrain: world.terrain ?? null,
    kmPerUnit: world.kmPerUnit ?? null,
    unmapped: list(world.unmapped),
    news: list(world.news).map(n => ({ ...n, heard: list(n.heard) })),
  };
  const port = ctx.port && typeof ctx.port === 'object' ? ctx.port : null;
  const pick = (port && chosen.get(port)) || { to: null, travel: null };
  const keep = () => { if (port) chosen.set(port, pick); };
  // The route to another place: the port works it out again (a view only; no command).
  const routeTo = to => port?.view?.('world', { to })?.route ?? null;
  let route = (pick.to ? routeTo(pick.to) : null) ?? world.route ?? null;
  const state = { selected: null };
  const root = h('div', { class: 'world-tab', dataset: { tab: 'world' } });
  let sheet = null;
  let unback = null;
  let mapWin = null;
  if (port) windows.get(port)?.close();

  // A mapped place, or one the story made up (no map position): both have a sheet.
  const anyPlace = id => data.places.find(p => p.id === id) ?? data.unmapped.find(p => p.id === id) ?? null;

  function closeSheet() {
    if (!sheet) return;
    sheet.remove();
    sheet = null;
    state.selected = null;
    if (unback) unback();
    unback = null;
    markSelected(root, null);
  }
  // The Route box and the map's line go to the place just opened.
  function aim(id) {
    if (route?.toId === id || route?.fromId === id) return;
    const next = routeTo(id);
    if (!next || next.toId !== id) return;
    route = next;
    pick.to = id;
    keep();
    view.setRoute(route);
    map?.setTrip(route.path);
  }
  function openWindow() {
    if (mapWin?.isOpen()) return;
    const saved = map?.saveView();
    mapWin = openMapWindow([view.mapFrame, view.routeSlot], {
      doc: ctx.doc, backStack: ctx.back, lift: ctx.lift,
      onClose: () => { mapWin = null; if (port) windows.delete(port); closeSheet(); map?.restoreView(saved); },
    });
    map?.reset();   // the bigger box gets a fitted view
    if (port) windows.set(port, mapWin);
  }
  const act = {
    // The sheet shows what is there now: the place's own fields.
    edit(target) {
      const item = anyPlace(target?.id);
      return ctx.edit?.({ ...target, ...(item?.removable ? { removable: true } : {}), current: { name: item?.name, kind: item?.kind, region: item?.region, about: item?.note, at: item?.told ?? whereOutside(item, data.places, data.kmPerUnit) } });
    },
    openPlace(id) {
      const place = anyPlace(id);
      if (!place) return;
      closeSheet();
      aim(id);
      state.selected = id;
      markSelected(root, id);
      // A town's sheet lists its sub-places; a sub-place's sheet leads back to its town.
      const groups = groupPlaces(data.places);
      const town = data.places.find(p => p.id === groups.parent.get(id)) ?? null;
      sheet = placeSheet(place, data, { ...ctx, edit: act.edit, town, subs: groups.subs.get(id) ?? [], open: act.openPlace }, closeSheet);
      (mapWin?.el ?? root).appendChild(sheet);
      unback = ctx.back?.push({ layer: 'sheet', close: closeSheet }) ?? null;
      state.reveal?.(id, sheet.querySelector('.wsheet'));
    },
  };

  const mapData = route ? { ...data, trip: { state: 'planned', placeIds: route.path } } : data;
  const map = mapCard(mapData, state, act, ctx);
  const known = data.places.length || data.unmapped.length || world.conditions?.rows?.length;
  const view = worldView({ places: data.places, unmapped: data.unmapped, route, nearby: world.nearby, conditions: world.conditions }, {
    map, prefs: ctx.prefs, openPlace: act.openPlace, travel: pick.travel,
    onTravel: type => { pick.travel = type; keep(); },
    onZoom: dir => map?.zoom(dir),
    onReset: () => map?.reset(),
    onExpand: openWindow,
  });
  root.appendChild(known ? view : h('p', { class: 'fine' }, 'Nothing is known about the world yet.'));
  return root;
}

// Works out the Route box and the Nearby times from the atlas's travel query (a calculation only): one answer per travel type, and the places along the way.

/** The travel types the Route box offers, in the order the chips show them, each with the atlas's travel mode. */
export const TRAVEL_TYPES = Object.freeze(['On foot', 'Horse', 'Cart', 'Boat']);
const MODES = Object.freeze({ 'On foot': 'foot', Horse: 'ride', Cart: 'wagon', Boat: 'boat' });
const WATER = /\b(?:river|canal|stream|lake|ferry|boat|barge|water|sea|ocean|lane|ship|voyage)\b/i;
const list = value => (Array.isArray(value) ? value : []);

// The atlas writes "1.5 days"; the box and the list show "1½ days".
const words = text => String(text ?? '').replace(/(^|\s)0\.5 day\b/, '$1½ day').replace(/(\d+)\.5 days\b/, '$1½ days');

// The place ids along the hops from `start`, in order, the route kinds used, and the rivers followed on their bank road (`banks`, the atlas's ids of those hops). A hop's far end is the one not already stood on.
function walk(hops, byId, start, banks = []) {
  const path = [];
  const kinds = [];
  const beside = [];
  const first = byId.get(hops[0]);
  const second = byId.get(hops[1]);
  let at = first && (first.from === start || first.to === start) ? start
    : first && second && [second.from, second.to].includes(first.from) ? first.to : first?.from;
  if (at) path.push(at);
  for (const id of hops) {
    const route = byId.get(id);
    if (!route) continue;
    at = route.from === at ? route.to : route.from;
    path.push(at);
    const kind = String(route.kind ?? '').trim().toLowerCase();
    const water = banks.includes(id) ? /river|canal|stream/.exec(kind)?.[0] : null;
    const seen = water ? beside : kinds;
    if (kind && !seen.includes(water ?? kind)) seen.push(water ?? kind);
  }
  return { path, kinds, beside };
}

function viaWords(trip, walked, names) {
  if (trip.source !== 'routes') return 'no known road; judged from the map';
  const stops = walked.path.slice(1, -1).map(id => names.get(id)).filter(Boolean);
  const road = [walked.kinds.length ? `by ${walked.kinds.join(' and ')}` : '', walked.beside.length ? `along the ${walked.beside.map(water => `${water} road`).join(' and the ')}` : ''].filter(Boolean).join(' and ');
  return [road, stops.length ? `via ${stops.join(', ')}` : ''].filter(Boolean).join(', ');
}

// One travel type's answer: { time, via, path }. A boat needs water on the way.
function answerFor(read, type, ctx) {
  const trip = read('atlas.travel', { from: ctx.fromId, to: ctx.toId, mode: MODES[type], map: ctx.map });
  if (!trip) return { time: 'unknown', via: '', path: [] };
  const walked = walk(list(trip.hops), ctx.byId, ctx.fromId, list(trip.banks));
  if (type === 'Boat' && !walked.kinds.some(kind => WATER.test(kind))) return { time: 'no water route', via: '', path: [] };
  return { time: words(trip.text), via: viaWords(trip, walked, ctx.names), path: walked.path };
}

/**
 * The route from `from` to `to` ({ id, name }): { fromId, toId, from, to, path, modes: { [travel type]: { time, via } } }, or null without both ends or
 * with no way at all on foot. `path` is the on-foot way's place ids (the map's line). `map` is the atlas map settings for an estimate from coordinates.
 */
export function routeBetween(read, { from = null, to = null, places = [], map = null } = {}) {
  if (!from?.id || !to?.id || from.id === to.id) return null;
  const ctx = {
    fromId: from.id, toId: to.id, map,
    byId: new Map(list(read('atlas.routes', {})).map(route => [route.id, route])),
    names: new Map(list(places).map(place => [place.id, place.name])),
  };
  const answers = TRAVEL_TYPES.map(type => [type, answerFor(read, type, ctx)]);
  if (answers[0][1].time === 'unknown') return null;
  const path = answers[0][1].path;
  return {
    fromId: from.id, toId: to.id, from: from.name, to: to.name,
    path: path.length > 1 ? path : [from.id, to.id],
    modes: Object.fromEntries(answers.map(([type, { time, via }]) => [type, { time, via }])),
  };
}

/** Each row with its time on foot from `fromId` (`time` is left out when the atlas cannot say). */
export function timesOnFoot(read, rows = [], fromId = null, map = null) {
  return list(rows).map(row => {
    const trip = fromId ? read('atlas.travel', { from: fromId, to: row.id, mode: MODES['On foot'], map }) : null;
    return { id: row.id, name: row.name, ...(trip?.text ? { time: words(trip.text) } : {}) };
  });
}

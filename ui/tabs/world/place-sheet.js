// Builds the place sheet: what the place is, kind, region, danger, what is cheap and dear there, distance from you, news, quests and people for one map place.
import { h } from '../../kit/dom.js';
import { glyph } from '../../kit/glyphs.js';
import { button } from '../../kit/controls.js';
import { placeGlyph } from './map.js';
import { timeWords } from './trip.js';
import { subName } from './map-groups.js';

const DANGER_WORDS = { safe: 'Safe', risky: 'Risky', dangerous: 'Dangerous' };
const POINTS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];

// "2.1 km", "300 m" (to 10 m), or '' with no scale.
function farText(km) {
  const metres = Math.max(10, Math.round(km * 100) * 10);
  return metres < 1000 ? `${metres} m` : `${Math.round(km * 10) / 10} km`;
}

/**
 * Words where a sub-place lies: as it was told ("150 m east of Hulkrow"; `ward`: the place it was told from, under the name it has now), else how far and which way
 * from its town ("2.1 km north-east of the centre of Auvoth"); one the map only guessed says so. Null when nothing says. The map's y grows down (north is up).
 */
export function whereFrom(place, town, kmPerUnit, ward = null) {
  if (place?.told) return ward ? place.told.replace(/\s+of\s.+$/i, () => ` of ${subName(ward, town)}`) : place.told;
  if (!town) return null;
  if (place?.guessed) return 'Not known yet: the map\'s guess';
  const dx = Number(place?.x) - Number(town.x), dy = Number(town.y) - Number(place?.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const units = Math.hypot(dx, dy);
  if (units < 1e-9) return `At the centre of ${town.name}`;
  const point = POINTS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
  return cap(`${Number(kmPerUnit) > 0 ? `${farText(units * Number(kmPerUnit))} ` : ''}${point} of the centre of ${town.name}`);
}
/**
 * Words for a known place out of town whose own words were not kept ("16 km north of Willow-Copse"), for its Edit box: from the nearest known place of
 * `places` that lies due one of the eight ways from it, so the words sent back give the same point. '' when there is none or no scale.
 */
export function whereOutside(place, places, kmPerUnit) {
  if (!place?.outside || place.guessed || !(Number(kmPerUnit) > 0)) return '';
  let best = null;
  for (const from of places) {
    if (from.id === place.id || from.guessed || from.name.includes(' / ') || (from.plane ?? '') !== (place.plane ?? '')) continue;
    const dx = Number(place.x) - Number(from.x), dy = Number(from.y) - Number(place.y), units = Math.hypot(dx, dy), turn = Math.atan2(dy, dx) / (Math.PI / 4);
    if (!(units * Number(kmPerUnit) >= 0.01) || Math.abs(turn - Math.round(turn)) > DUE || (best && best.units <= units)) continue;
    best = { units, text: `${farText(units * Number(kmPerUnit))} ${POINTS[(Math.round(turn) + 8) % 8]} of ${from.name}` };
  }
  return best?.text ?? '';
}
const DUE = 0.01;   // an eighth of a turn is 1: within half a degree of the way named
const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : text);

/** Words how far a place is from you along the planned trip, or null when it is not on the trip (or is where you are). */
export function fromYou(place, world = {}) {
  if (place.here) return 'You are here';
  const legs = world.trip?.legs ?? [];
  let minutes = 0;
  let km = 0;
  for (const leg of legs) {
    minutes += Number(leg.minutes) || 0;
    km += Number(leg.km) || 0;
    if (leg.to === place.name) return `${km ? `${km} km on foot · ` : ''}${timeWords(minutes)}`;
  }
  return null;
}

function personName(world, id) {
  for (const f of world.factions ?? []) {
    const m = f.members?.find(member => member.personId === id);
    if (m) return m.name;
  }
  return cap(id);
}

/** Builds the sheet for `place`; ctx = { rpg, go(tab, args), edit(target), town (its town, for a sub-place), subs (a town's sub-places), open(id) }; onClose() closes it. */
export function placeSheet(place, world = {}, ctx = {}, onClose = () => {}) {
  const news = (world.news ?? []).filter(n => n.placeId === place.id).map(n => n.title);
  const from = fromYou(place, world);
  const rows = [];
  const add = (label, value) => rows.push(h('dt', null, label), h('dd', null, value));
  // (a place out of town has no such line)
  const where = ctx.town || !place.outside ? whereFrom(place, ctx.town, world.kmPerUnit, (world.places ?? []).find(p => p.id === place.from) ?? null) : null;
  if (where) add('Where', where);
  add('Status', place.here ? 'You are here' : place.visited ? 'Visited' : 'Not visited yet');
  if (from) add('From you', from);
  const links = (world.routes ?? []).filter(r => r.a === place.id || r.b === place.id)
    .map(r => (world.places ?? []).find(p => p.id === (r.a === place.id ? r.b : r.a))?.name).filter(Boolean);
  if (place.tags?.length) add('Features', place.tags.join(', '));
  if (place.cheap?.length) add('Cheap here', place.cheap.join(', '));
  if (place.dear?.length) add('Dear here', place.dear.join(', '));
  if (links.length) add('Routes to', [...new Set(links)].join(', '));
  const subs = ctx.subs ?? [];
  if (subs.length) {
    add(`Places here (${subs.length})`, h('div', { class: 'subs' }, subs.map(s => button({
      label: subName(s, place), className: 'plink', dataset: { sub: s.id }, onClick: () => ctx.open?.(s.id),
    }))));
  }
  if (news.length) add('News', news.map((t, i) => [i ? h('br') : null, t]));
  if (place.quests?.length) add('Quests', place.quests.map((t, i) => [i ? h('br') : null, t]));
  if (place.people?.length) {
    add('People', place.people.map(id => button({
      label: personName(world, id),
      className: 'plink',
      dataset: { personId: id },
      onClick: () => ctx.go?.('people', { personId: id }),
    })));
  }
  const showDanger = ctx.rpg !== false && DANGER_WORDS[place.danger];
  return h(
    'div',
    { class: 'wov', dataset: { sheet: 'place' }, onClick: e => { if (e.target === e.currentTarget) onClose(); } },
    h('div', { class: 'wsheet', role: 'dialog', 'aria-label': place.name },
      h('span', { class: 'grab' }),
      ctx.town ? button({ label: `‹ ${ctx.town.name}`, ariaLabel: `Back to ${ctx.town.name}`, className: 'up', dataset: { up: ctx.town.id }, onClick: () => ctx.open?.(ctx.town.id) }) : null,
      h('div', { class: 'dh' },
        h('span', { class: 'tl' }, glyph(placeGlyph(place.kind))),
        h('div', null,
          h('div', { class: 'dn' }, ctx.town ? subName(place, ctx.town) : place.name),
          h('div', { class: 'chips' },
            h('span', { class: 'lvl2' }, place.kind),
            place.region ? h('span', { class: 'lvl2' }, place.region) : null,
            showDanger ? h('span', { class: ['lvl2', 'dz', `dz-${place.danger}`] }, DANGER_WORDS[place.danger]) : null,
            place.visited ? null : h('span', { class: 'lvl2' }, 'not visited yet'))),
        button({ label: 'Edit', ariaLabel: `Edit ${place.name}`, className: 'ed', onClick: () => ctx.edit?.({ kind: 'place', id: place.id }) }),
        button({ tone: 'icon', label: 'Close', className: 'x', icon: h('span', null, '×'), onClick: onClose })),
      place.note ? h('p', { class: 'about' }, place.note) : null,
      rows.length ? h('dl', { class: 'kv' }, rows) : null,
      h('p', { class: 'fine' }, 'To go there, say so in the story; code plans the route at the party pace.')),
  );
}

// Draws trackers in play (the You tab's Trackers and the Story page's list): a folding group box per pack tab, a card per tracker, and its parts:
// map rows with a bar from the middle 0 line and the number, tiles, label and value lines (a bar for a number with a maximum), or one plain line.
// Draws the parts of ui/select/tracker-parts.js as cut by ui/select/tracker-views.js.
import { h } from '../../kit/dom.js';

// The groups the reader opened or closed this session (by group key and place), so a redraw keeps them.
const folds = new Map();

function mapRow(row) {
  const bar = h('i', { class: row.tone, style: { left: `${row.from}%`, width: `${row.width}%` } });
  return h('div', { class: 'tk-row', dataset: { key: row.key } },
    h('span', { class: 'tk-l' }, row.label),
    h('span', { class: 'tk-bar', 'aria-hidden': 'true' }, bar, h('b')),
    h('span', { class: ['tk-v', row.tone] }, row.text));
}

function mapPart(part) {
  const rows = part.rows.map(mapRow);
  if (!part.more) return rows;
  const hidden = h('div', { class: 'tk-rest', hidden: true }, part.more.rows.map(mapRow));
  const more = h('button', { type: 'button', class: 'tk-more', 'aria-expanded': 'false', onClick: () => { hidden.removeAttribute('hidden'); more.remove(); } }, part.more.text);
  return [...rows, more, hidden];
}

const tiles = part => h('div', { class: 'tk-tiles', style: { '--tk-n': String(part.tiles.length) } }, part.tiles.map(tile => h('div', { class: 'tk-tile', dataset: { key: tile.key } },
  h('span', { class: 'tk-l' }, tile.label),
  h('span', { class: ['tk-tv', tile.tone] }, tile.value))));

const fields = part => h('div', { class: 'tk-fields' }, part.fields.map(f => h('div', { class: 'tk-f', dataset: { key: f.key } },
  h('span', { class: 'tk-l' }, f.label),
  h('span', { class: ['tk-fv', f.tone] }, f.value),
  Number.isFinite(f.pct) ? h('span', { class: 'tk-fb', 'aria-hidden': 'true' }, h('i', { style: { width: `${f.pct}%` } })) : null)));

/** → the nodes of one tracker's parts. */
export function trackerParts(parts = []) {
  return parts.map(part => {
    if (part.type === 'map') return mapPart(part);
    if (part.type === 'tiles') return tiles(part);
    if (part.type === 'fields') return fields(part);
    return h('p', { class: 'tk-none' }, part.text);
  });
}

/** One tracker's card: `head` the header nodes (its name, and on the Story page its switch and Edit). */
export function trackerCard(tracker, head) {
  return h('div', { class: 'tk-card', dataset: { tracker: tracker.id } }, head, trackerParts(tracker.parts));
}

/**
 * One folding group box: its ▾/▸ header and its cards. `place` keeps the reader's fold per place ('you' or 'story'); `card(tracker)` draws a card.
 * A group opens as the model says (`group.open`) until the reader folds it.
 */
export function trackerGroup(group, place, card) {
  const id = `${place}:${group.key}`;
  const open = folds.has(id) ? folds.get(id) : group.open !== false;
  const body = h('div', { class: 'tk-gb', hidden: !open }, group.trackers.map(card));
  const mark = h('b', { 'aria-hidden': 'true' }, open ? '▾' : '▸');
  const head = h('button', {
    type: 'button', class: 'tk-gh', 'aria-expanded': String(open), dataset: { fold: group.key },
    onClick: () => {
      const now = body.hasAttribute('hidden');
      if (now) body.removeAttribute('hidden'); else body.setAttribute('hidden', '');
      folds.set(id, now);
      mark.textContent = now ? '▾' : '▸';
      head.setAttribute('aria-expanded', String(now));
    },
  }, mark, h('span', null, group.title));
  return h('section', { class: 'tk-grp', dataset: { group: group.key } }, head, body);
}

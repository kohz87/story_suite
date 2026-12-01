// Builds Recent checks: each check's result in its colour band (green success, amber at a cost, red failure, blue great), with who, the skill or plain check, the difficulty and the total.
// rows come from ui/select/game-checks.js: [{ who, label, dc, die, total, band, tone }].
import { h } from '../../kit/dom.js';

/** Builds the list; with no checks it says none have been rolled. */
export function buildRecentChecks(rows = []) {
  if (!rows.length) return h('section', { class: 'gchecks', dataset: { card: 'recent-checks' } }, h('div', { class: 'gsh' }, 'Recent checks'), h('p', { class: 'fine' }, 'No checks rolled yet.'));
  return h('section', { class: 'gchecks', dataset: { card: 'recent-checks' } }, h('div', { class: 'gsh' }, 'Recent checks'),
    h('div', { class: 'gevents' }, rows.map(row => h('div', { class: ['gcheck', `band-${row.tone}`].join(' '), dataset: { band: row.tone } },
      h('span', { class: 'gcheck-band' }, row.band),
      h('span', null, h('b', null, row.who), h('small', null, `${row.label}${row.dc !== null ? ` · vs ${row.dc}` : ''}`)),
      h('span', { class: 'gevent-date' }, row.total !== null ? String(row.total) : '—')))));
}

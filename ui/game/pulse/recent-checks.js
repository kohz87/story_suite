// Builds Recent checks: each check's who and what, its working, and its result in a coloured band (success and great green, at a cost amber, failure red).
// rows come from ui/select/game-checks.js: [{ who, what, working, band, tone }].
import { h } from '../../kit/dom.js';

/** Builds the box; with no checks it says none have been rolled. */
export function buildRecentChecks(rows = []) {
  return h('div', { class: 'gbox gevl', dataset: { card: 'recent-checks' } },
    rows.length ? rows.map(row => h('div', { class: ['gline', 'gcheck', `band-${row.tone}`].join(' '), dataset: { band: row.tone } },
      h('span', null, [row.who, row.what].filter(Boolean).join(' · '), row.working ? h('small', null, ` · ${row.working}`) : null),
      h('span', { class: 'gband' }, row.band)))
      : h('p', { class: 'ghint' }, 'No checks rolled yet.'));
}

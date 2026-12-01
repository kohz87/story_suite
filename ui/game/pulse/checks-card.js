// Builds the Checks box: the rules a check runs on (roll before the reply, social checks use the dossier, difficulty when none is written, social strength).
// rows come from ui/select/game-pulse.js; a row not supplied is not shown.
import { h } from '../../kit/dom.js';
import { buildSettingRow } from '../setting-row.js';

/** Builds the box; ctx = { setSetting(key, value) }. */
export function buildChecksCard(rows = [], ctx = {}) {
  return h('div', { class: 'gbox grows', dataset: { card: 'checks' } },
    rows.length ? rows.map(row => buildSettingRow(row, ctx)) : h('p', { class: 'ghint' }, 'No check settings are on.'));
}

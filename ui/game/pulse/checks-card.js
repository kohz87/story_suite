// Builds the Checks card: the rules a check runs on (difficulty when none is written, roll before the reply, social checks use the dossier, social strength and most a check moves).
// rows are the settings rows for these (ui/select/settings-director.js and the feature rows); a row not supplied is not shown.
import { h } from '../../kit/dom.js';
import { buildSettingRow } from '../setting-row.js';

/** Builds the card; ctx = { setSetting(key, value) }. */
export function buildChecksCard(rows = [], ctx = {}) {
  return h('section', { class: 'gcard', dataset: { card: 'checks' } },
    h('div', { class: 'gsh' }, 'Checks'),
    rows.length ? h('div', { class: 'gsteer-rows' }, rows.map(row => buildSettingRow(row, ctx)))
      : h('p', { class: 'fine' }, 'No check settings are on.'));
}

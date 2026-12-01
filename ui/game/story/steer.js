// Builds the Steer the story section: the Director settings the Story page owns, in the mock's order, each drawn by the shared setting row.
// rows are the Director settings rows (ui/select/settings-director.js); a row missing from them is left out, so nothing invents a control.
import { h } from '../../kit/dom.js';
import { buildSettingRow } from '../setting-row.js';

export const STEER_ORDER = Object.freeze([
  'director.note', 'director.keepNote', 'director.genre', 'director.when', 'director.autoAccept', 'director.stallDays', 'director.lowThreads',
  'director.hideBehind', 'director.sceneSpoilers', 'director.recent', 'director.maxTokens',
]);

/** Returns the rows the Steer section shows, in STEER_ORDER. */
export function steerRows(rows = []) {
  const byKey = new Map(rows.filter(row => row && typeof row.key === 'string').map(row => [row.key, row]));
  return STEER_ORDER.map(key => byKey.get(key)).filter(Boolean);
}

/** Builds the Steer section from the Director rows; ctx = { setSetting(key, value) }. */
export function buildSteer(rows = [], ctx = {}) {
  const shown = steerRows(rows);
  return h('section', { class: 'gsteer', dataset: { card: 'steer' } },
    h('div', { class: 'gsh' }, 'Steer the story'),
    shown.length ? h('div', { class: 'gsteer-rows' }, shown.map(row => buildSettingRow(row, ctx))) : h('p', { class: 'fine' }, 'No story settings are on.'));
}

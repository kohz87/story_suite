// Builds the World pulse box: the pulse's own settings (Off / Quiet / Lively, invents small events, show the roll under replies) as shared setting rows.
import { h } from '../../kit/dom.js';
import { buildSettingRow } from '../setting-row.js';

/** Builds the box from the pulse rows; ctx = { setSetting(key, value) }. */
export function buildWorldPulse(rows = [], ctx = {}) {
  return h('div', { class: 'gbox grows', dataset: { card: 'world-pulse' } },
    rows.length ? rows.map(row => buildSettingRow(row, ctx)) : h('p', { class: 'ghint' }, 'The World pulse is switched off in Settings.'));
}

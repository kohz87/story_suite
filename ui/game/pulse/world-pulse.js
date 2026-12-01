// Builds the World pulse card: the pulse's own switches (Off / Quiet / Lively, invents events, show the roll under replies) as shared setting rows, and the pulse's mode in words.
// rows are the Director's pulse rows; pulse = { mode ('off' | 'quiet' | 'lively'), quiet } from the Story view-model.
import { h } from '../../kit/dom.js';
import { buildSettingRow } from '../setting-row.js';

const MODE = Object.freeze({ off: 'Off', quiet: 'Quiet', lively: 'Lively' });

/** Builds the card; ctx = { setSetting(key, value) }. */
export function buildWorldPulse(rows = [], pulse = {}, ctx = {}) {
  const mode = MODE[pulse.mode] ?? 'Lively';
  return h('section', { class: 'gcard', dataset: { card: 'world-pulse' } },
    h('div', { class: 'gsh' }, 'World pulse'),
    h('p', { class: 'fine' }, pulse.quiet ? 'Quiet scene: no pulse until the scene changes.' : `The pulse is ${mode.toLowerCase()}: the world moves between replies.`),
    rows.length ? h('div', { class: 'gsteer-rows' }, rows.map(row => buildSettingRow(row, ctx))) : null);
}

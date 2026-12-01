// Builds the Steer the story box: the Director settings the Story page owns, in the order the view-model gives them, then Plan arc now and Reset.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { buildSettingRow } from '../setting-row.js';

/** The rows that differ from their default: what Reset writes back (a row with no default is left alone). */
export function changedRows(rows = []) {
  return rows.filter(row => row.default !== null && row.default !== undefined && row.value !== row.default);
}

/** Builds the box; ctx = { setSetting(key, value), command(name, payload), busy }. */
export function buildSteer(rows = [], ctx = {}) {
  return h('div', { class: 'gbox grows', dataset: { card: 'steer' } },
    rows.length ? rows.map(row => buildSettingRow(row, ctx)) : h('p', { class: 'ghint' }, 'No story settings are on.'),
    h('div', { class: 'gacts' },
      button({ label: ctx.busy ? 'Planning…' : 'Plan arc now', className: 'gbtn gp', disabled: ctx.busy === true, dataset: { act: 'plan-now' }, onClick: () => ctx.command?.('arc.plan', { note: '' }) }),
      button({ label: 'Reset', className: 'gbtn', dataset: { act: 'steer-reset' }, onClick: async () => { for (const row of changedRows(rows)) await ctx.setSetting?.(row.key, row.default); } })));
}

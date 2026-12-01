// Builds Check numbers: each group of numbers the code rolls with, told in one line, with Edit to open its fields; Reset all to default while any number can be edited.
// numbers = { fromSettings, groups: [{ id, label, summary, rows }] } (ui/select/game-numbers.js); ctx = { setSetting(key, value), onReset(rows), memo (the open group) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { buildSettingRow } from '../setting-row.js';

function group(item, ctx, memo) {
  const fields = h('div', { class: 'gfieldset', hidden: memo.open === item.id ? null : true }, item.rows.map(row => buildSettingRow(row, ctx)));
  const edit = item.rows.length ? button({
    label: 'Edit', ariaLabel: `Edit ${item.label}`, className: 'gbtn', dataset: { act: 'numbers-edit', group: item.id },
    onClick: () => {
      const on = fields.hasAttribute('hidden');
      if (on) fields.removeAttribute('hidden'); else fields.setAttribute('hidden', '');
      memo.open = on ? item.id : null;
    },
  }) : null;
  return h('div', { class: 'gnumbers', dataset: { group: item.id } },
    h('b', null, item.label), h('div', { class: 'gnumbers-line' }, h('small', null, item.summary), edit), fields);
}

/** Builds the box. */
export function buildCheckNumbers(numbers = {}, ctx = {}) {
  const groups = numbers.groups ?? [];
  const memo = ctx.memo ?? {};
  const editable = groups.flatMap(item => item.rows);
  return h('div', { class: 'gbox grows', dataset: { card: 'check-numbers' } },
    groups.map(item => group(item, ctx, memo)),
    editable.length ? h('div', { class: 'gacts' }, button({ label: 'Reset all to default', className: 'gbtn', dataset: { act: 'checks-reset' }, onClick: () => ctx.onReset?.(editable) })) : null);
}

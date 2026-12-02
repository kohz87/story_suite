// Builds Check numbers: each group of numbers the code rolls with, told in one line, with Edit to open its fields in the edit window; Reset all to default while any number can be edited.
// numbers = { fromSettings, groups: [{ id, label, summary, rows }] } (ui/select/game-numbers.js); ctx = { setSetting(key, value), onReset(rows), window ({ doc, backStack } for the edit window) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { buildSettingRow } from '../setting-row.js';

// Edit opens the group's fields in the edit window; each number is written as it is changed (the window only has Close).
function group(item, ctx) {
  const edit = item.rows.length ? button({
    label: 'Edit', ariaLabel: `Edit ${item.label}`, className: 'gbtn', dataset: { act: 'numbers-edit', group: item.id },
    onClick: () => openEditWindow(ctx.window ?? {}, { id: 'check-numbers', title: item.label, save: null, content: h('div', { class: 'gfieldset grows' }, item.rows.map(row => buildSettingRow(row, ctx))) }),
  }) : null;
  return h('div', { class: 'gnumbers', dataset: { group: item.id } },
    h('b', null, item.label), h('div', { class: 'gnumbers-line' }, h('small', null, item.summary), edit));
}

/** Builds the box. */
export function buildCheckNumbers(numbers = {}, ctx = {}) {
  const groups = numbers.groups ?? [];
  const editable = groups.flatMap(item => item.rows);
  return h('div', { class: 'gbox grows', dataset: { card: 'check-numbers' } },
    groups.map(item => group(item, ctx)),
    editable.length ? h('div', { class: 'gacts' }, button({ label: 'Reset all to default', className: 'gbtn', dataset: { act: 'checks-reset' }, onClick: () => ctx.onReset?.(editable) })) : null);
}

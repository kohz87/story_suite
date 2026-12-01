// Draws the Packs page's "Custom data" card: this chat's data-module trackers with an on/off switch per chat, Migrate for a pack's update, Edit for the reader's own, and + New tracker.
import { h } from '../kit/dom.js';
import { toggle } from '../kit/controls.js';

/** One tracker's row: its name and line, the per-chat switch, then Migrate or Edit when they apply. */
function trackerRow(row, act) {
  const sw = toggle({ checked: row.on, label: row.name, onChange: value => act('trackers.toggle', { id: row.id, on: value }) });
  const actions = [
    row.canMigrate ? h('button', { type: 'button', class: 'btn2', dataset: { migrate: row.id }, onClick: () => act('trackers.migrate', row.id) }, 'Migrate') : null,
    row.canEdit ? h('button', { type: 'button', class: 'btn2', dataset: { edit: row.id }, onClick: () => act('trackers.open', { edit: row.id }) }, 'Edit') : null,
  ].filter(Boolean);
  return h('div', { class: ['srow', 'swrow'], dataset: { tracker: row.id } },
    h('span', { class: 'lb' }, h('b', row.name), row.desc ? h('small', row.desc) : null),
    h('span', { class: 'ctl' }, actions, sw));
}

/**
 * `custom` = selectCustomData() output (ui/select/custom-data.js); `ctx.act(key, value)` runs `trackers.toggle` ({ id, on }), `trackers.migrate` (id),
 * `trackers.open` ({ edit: id }) and `trackers.new` (none). Returns one `.sgrp` card.
 */
export function renderTrackerCard(custom, ctx = {}) {
  const act = (key, value) => ctx.act?.(key, value);
  const rows = Array.isArray(custom?.rows) ? custom.rows : [];
  const count = custom?.count ?? rows.length;
  const cap = custom?.cap ?? 0;
  return h('div', { class: 'sgrp', dataset: { card: 'custom-data' } },
    h('div', { class: 'gt' }, 'Custom data', h('small', ` (trackers this chat keeps · ${count} of ${cap})`)),
    rows.length ? rows.map(row => trackerRow(row, act)) : h('p', { class: 'fine' }, 'No trackers in this chat yet.'),
    h('div', { class: 'srow wide' }, h('span', { class: 'lb' }, h('small', 'A tracker is added from a template, then changed with Edit.')),
      h('span', { class: 'ctl' }, custom?.canAdd === false ? null : h('button', { type: 'button', class: 'btn2 pri', onClick: () => act('trackers.new') }, '+ New tracker'))));
}

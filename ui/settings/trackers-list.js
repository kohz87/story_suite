// Draws the Packs page's "Custom data": this chat's data-module trackers with an on/off switch per chat, Migrate for a pack's update, Edit for the reader's own, and + New tracker.
import { h } from '../kit/dom.js';
import { toggle } from '../kit/controls.js';

/** One tracker's box: its name, where it is from and its line, then Migrate or Edit when they apply, and the switch. */
function trackerRow(row, act) {
  const sw = toggle({ checked: row.on, label: row.name, disabled: row.locked, onChange: value => act('trackers.toggle', { id: row.id, on: value }) });
  const actions = [
    row.canMigrate ? h('button', { type: 'button', class: 'btn2', dataset: { migrate: row.id }, onClick: () => act('trackers.migrate', row.id) }, row.migrateTo ? `Migrate to ${row.migrateTo}` : 'Migrate') : null,
    row.canEdit ? h('button', { type: 'button', class: 'btn2', dataset: { edit: row.id }, onClick: () => act('trackers.open', { edit: row.id }) }, 'Edit') : null,
  ].filter(Boolean);
  return h('div', { class: 'pkbox', dataset: { tracker: row.id } },
    h('div', { class: 'pkhead' },
      h('span', { class: 'pkt' },
        h('span', { class: 'pkn' }, h('b', row.name), row.from ? h('small', ` ${row.from}`) : null),
        row.desc ? h('span', { class: 'pkw' }, row.desc) : null,
        row.on ? h('span', { class: 'pklock' }, 'In use: stays on in this chat.') : null),
      h('span', { class: 'pkr' }, actions, sw)));
}

/**
 * `custom` = selectCustomData() output (ui/select/custom-data.js), with the RPG's own blocks named in `rpgOwned`; `ctx.act(key, value)` runs
 * `trackers.toggle` ({ id, on }), `trackers.migrate` (id), `trackers.open` ({ edit: id }) and `trackers.new` (none). Returns the label, the boxes and the dashed + New tracker box.
 */
export function renderTrackerCard(custom, ctx = {}) {
  const act = (key, value) => ctx.act?.(key, value);
  const rows = Array.isArray(custom?.rows) ? custom.rows : [];
  const full = custom?.canAdd === false;
  const add = h('button', { type: 'button', class: 'pknew', disabled: full, onClick: () => act('trackers.new') },
    h('b', '+ New tracker'),
    h('span', full ? `This chat keeps the most trackers it can (${custom.cap}).` : 'name it, say what the narrator should track, and it appears here and on the card if you want'));
  return h('div', { class: 'pkcustom', dataset: { card: 'custom-data' } },
    h('div', { class: 'gsh' }, 'Custom data ', h('small', '(trackers this chat keeps)')),
    rows.length ? rows.map(row => trackerRow(row, act)) : h('p', { class: 'fine' }, 'No trackers in this chat yet.'),
    custom?.rpgOwned?.length ? h('p', { class: 'fine' }, `${custom.rpgOwned.join(', ')} belong to the RPG: see Party.`) : null,
    add);
}

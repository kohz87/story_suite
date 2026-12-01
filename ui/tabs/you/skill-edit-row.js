// One skill's row in the Skills Edit sheet: its fields, Save (skills.edit with only the fields the reader changed) and Remove. A refused save shows the
// engine's reason on the row. ctx = { command(type, payload) → result, done() after a save or a removal }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { textField, rankField, costField, practiceField } from './skill-fields.js';
import { writeId } from './write-id.js';

/** Reads the row's fields, as the skills.edit payload keeps them (without the write id). */
function valuesOf(el) {
  const val = field => el.querySelector(`[data-field="${field}"]`)?.value ?? '';
  return { name: val('name').trim(), rank: val('rank'), cost: val('cost'), progress: Number(val('progress')), description: val('description').trim() };
}

/** The fields of `now` that differ from `skill`: a Save that left the practice alone must not pin it (the engine sets rank and practice as the reader's own). */
function changedOf(skill, now) {
  const was = { name: skill.name ?? '', rank: skill.rank, cost: skill.cost, progress: skill.progress, description: skill.description ?? '' };
  return Object.fromEntries(Object.entries(now).filter(([field, value]) => value !== was[field]));
}

/** → the row element for `skill` (a skill of selectYou's `skills`: id, name, rank, progress, cost, description). */
export function skillEditRow(skill, ctx = {}) {
  const el = h('div', { class: 'you-edit-row', dataset: { skill: skill.id } },
    textField('Name', 'name', skill.name, { required: true }),
    h('div', { class: 'you-f-row' }, rankField(skill.rank), practiceField(skill.progress), costField(skill.cost)),
    textField('What it does', 'description', skill.description, { max: 120 }));
  const msg = h('p', { class: 'you-msg', role: 'alert' });
  const send = async payload => {
    if (Object.keys(payload).length === 0) { ctx.done?.(); return; }
    const result = await ctx.command?.('skills.edit', { write: writeId(), id: skill.id, ...payload });
    if (result?.ok === false) { msg.textContent = result.message ?? 'That did not save.'; return; }
    ctx.done?.();
  };
  return h('div', null, el, msg,
    h('div', { class: 'you-acts' },
      button({ label: 'Save', tone: 'primary', className: 'you-save', onClick: () => send(changedOf(skill, valuesOf(el))) }),
      button({ label: 'Remove', tone: 'danger', className: 'you-remove', onClick: () => send({ remove: true }) })));
}

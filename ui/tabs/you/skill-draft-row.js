// One skill's fields in the Skills Edit window (name, rank, practice of 100, what it does, strain cost, Remove), and what a row stands for when the
// reader presses Save. A row with no `skill` is a new one. Removing an old skill only marks its row (Undo brings it back); Save sends it all at once.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { textField, rankField, costField, practiceField } from './skill-fields.js';

const valueOf = (el, field) => el.querySelector(`[data-field="${field}"]`)?.value ?? '';

/** → the row element for `skill` (a skill of selectYou's `skills`), or an empty one for a new skill. */
export function skillDraftRow(skill = null, { onRemove = null } = {}) {
  const el = h('div', { class: 'you-edit-row', dataset: { skill: skill?.id ?? '', fresh: skill ? null : '1' } },
    textField('Name', 'name', skill?.name ?? '', { required: true, max: 40 }),
    h('div', { class: 'you-f-row' }, rankField(skill?.rank ?? 'Novice'), practiceField(skill?.progress ?? 0), costField(skill?.cost ?? 'free')),
    textField('What it does', 'description', skill?.description ?? '', { max: 120 }));
  const remove = button({ label: 'Remove skill', tone: 'danger', className: 'you-remove', onClick: () => {
    if (!skill) { el.remove(); onRemove?.(); return; }
    const gone = el.dataset.removed !== '1';
    el.dataset.removed = gone ? '1' : '';
    el.classList.toggle('you-gone', gone);
    remove.textContent = gone ? 'Undo remove' : 'Remove skill';
  } });
  el.appendChild(h('div', { class: 'you-acts' }, remove));
  return el;
}

/**
 * What Save asks for: `rows` the row elements, `skills` the saved ones. → { skills: [entry], remove: [id] } for skills.apply: an old row sends only the fields the
 * reader changed (a rank or practice left alone is not pinned), a removed one is in `remove`, a new row with a name is added (`fresh`: refused when the name is taken, never an overwrite), a new row with no name is ignored.
 */
export function savedChanges(rows, skills) {
  const out = { skills: [], remove: [] };
  for (const el of rows) {
    const now = { name: valueOf(el, 'name').trim(), rank: valueOf(el, 'rank'), cost: valueOf(el, 'cost'), progress: Number(valueOf(el, 'progress')), description: valueOf(el, 'description').trim() };
    const was = skills.find(skill => skill.id === el.dataset.skill);
    if (!was) { if (now.name) out.skills.push({ ...now, fresh: true }); continue; }
    if (el.dataset.removed === '1') { out.remove.push(was.id); continue; }
    const before = { name: was.name ?? '', rank: was.rank, cost: was.cost, progress: was.progress, description: was.description ?? '' };
    const changed = Object.fromEntries(Object.entries(now).filter(([field, value]) => value !== before[field]));
    if (Object.keys(changed).length) out.skills.push({ id: was.id, ...changed });
  }
  return out;
}

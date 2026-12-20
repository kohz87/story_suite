// One skill's fields in the Skills Edit window (name, rank, practice of 100, what it does, Remove), and what a row stands for when the
// reader presses Save. A row with no `skill` is a new one. Removing an old skill only marks its row (Undo brings it back); so does "Same skill as…" (./skill-merge.js);
// Save sends it all at once.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { textField, rankField, practiceField } from './skill-fields.js';
import { mergeField } from './skill-merge.js';

const valueOf = (el, field) => el.querySelector(`[data-field="${field}"]`)?.value ?? '';

/** → the row element for `skill` (a skill of selectYou's `skills`), or an empty one for a new skill. `others`: the other saved skills a saved one may join. */
export function skillDraftRow(skill = null, { onRemove = null, others = [] } = {}) {
  const el = h('div', { class: 'you-edit-row', dataset: { skill: skill?.id ?? '', fresh: skill ? null : '1' } },
    textField('Name', 'name', skill?.name ?? '', { required: true, max: 40 }),
    h('div', { class: 'you-f-row' }, rankField(skill?.rank ?? 'Novice'), practiceField(skill?.progress ?? 0)),
    textField('What it does', 'description', skill?.description ?? '', { max: 120 }));
  const remove = button({ label: 'Remove skill', tone: 'danger', className: 'you-remove', onClick: () => {
    if (!skill) { el.remove(); onRemove?.(); return; }
    const gone = el.dataset.removed !== '1';
    el.dataset.removed = gone ? '1' : '';
    el.classList.toggle('you-gone', gone);
    remove.textContent = gone ? 'Undo remove' : 'Remove skill';
    const pick = el.querySelector('.you-join-pick select');
    if (pick) pick.disabled = gone;   // (a removed skill joins none)
  } });
  // (a skill that joins another is not also removed: Undo is the way back)
  if (skill && others.length) {
    const join = mergeField(el, others, joining => { remove.disabled = joining; });
    el.append(join.pick, join.note);
  }
  el.appendChild(h('div', { class: 'you-acts' }, remove));
  return el;
}

/**
 * What Save asks for: `rows` the row elements, `skills` the saved ones. → { skills: [entry], remove: [id], merge?: [{ from, into }] } for skills.apply: an old row sends only the fields the
 * reader changed (a rank or practice left alone is not pinned), a removed one is in `remove`, a new row with a name is added (`fresh`: refused when the name is taken, never an overwrite), a new row with no name is ignored, a row that joins another is in `merge` (its own changes stay out: it is going).
 */
export function savedChanges(rows, skills) {
  const out = { skills: [], remove: [] };
  const joins = [];
  for (const el of rows) {
    const now = { name: valueOf(el, 'name').trim(), rank: valueOf(el, 'rank'), progress: Number(valueOf(el, 'progress')), description: valueOf(el, 'description').trim() };
    const was = skills.find(skill => skill.id === el.dataset.skill);
    if (!was) { if (now.name) out.skills.push({ ...now, fresh: true }); continue; }
    if (el.dataset.removed === '1') { out.remove.push(was.id); continue; }
    if (el.dataset.merge) { joins.push({ from: was.id, into: el.dataset.merge }); continue; }
    const before = { name: was.name ?? '', rank: was.rank, progress: was.progress, description: was.description ?? '' };
    const changed = Object.fromEntries(Object.entries(now).filter(([field, value]) => value !== before[field]));
    if (Object.keys(changed).length) out.skills.push({ id: was.id, ...changed });
  }
  if (joins.length) out.merge = joins;
  return out;
}

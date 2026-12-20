// "Same skill as…" on a saved skill's row in the Skills Edit window: a small choice that lists the other skills. Once chosen the row reads "Joins <name>
// when you save." with Undo until Save; the pair goes out as one `merge` row of the same skills.apply as the rest of the window, so they save together or not at all.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

/**
 * `mergeField(row, others, onChange)`: → { pick, note } for the row element `row` (its saved skill's id is in `row.dataset.skill`): `others` are the other saved skills
 * ({ id, name }); the choice is kept on `row.dataset.merge` (the id it joins, or ''). `onChange(joining)` is told when it changes.
 */
export function mergeField(row, others, onChange = () => {}) {
  const select = h('select', { dataset: { field: 'merge' } },
    h('option', { value: '' }, 'Not the same as another'),
    others.map(other => h('option', { value: other.id }, other.name)));
  const pick = h('label', { class: 'you-f you-join-pick' }, h('span', null, 'Same skill as…'), select);
  const text = h('span', { class: 'you-joins-text' });
  const undo = button({ label: 'Undo', className: 'you-join-undo', onClick: () => set('') });
  const note = h('p', { class: 'you-joins', role: 'status' }, text, undo);
  function set(id) {
    const target = others.find(other => other.id === id);
    row.dataset.merge = target ? target.id : '';
    row.classList.toggle('you-joining', Boolean(target));
    select.value = target ? target.id : '';
    text.textContent = target ? `Joins ${target.name} when you save.` : '';
    pick.hidden = Boolean(target);
    note.hidden = !target;
    onChange(Boolean(target));
  }
  select.addEventListener('change', () => set(select.value));
  set('');
  return { pick, note };
}

/** → the reason a Save cannot go ahead, or '': a skill joins one that is being removed or is joining another itself. `rows` are the row elements. */
export function mergeProblem(rows) {
  const by = id => rows.find(el => el.dataset.skill === id);
  for (const el of rows) {
    const into = by(el.dataset.merge);
    if (!el.dataset.merge || !into) continue;
    const name = which => which.querySelector('[data-field="name"]')?.value || 'that skill';
    if (into.dataset.removed === '1') return `${name(el)} joins ${name(into)}, which is being removed. Undo one of them first.`;
    if (into.dataset.merge) return `${name(el)} joins ${name(into)}, which joins another skill itself. Undo one of them first.`;
  }
  return '';
}

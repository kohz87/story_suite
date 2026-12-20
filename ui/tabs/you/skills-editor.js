// The Skills Edit window's body: Export and Import on top, one box per skill (name, rank, practice of 100, what it does, Remove),
// Add a skill, and Save / Cancel. Save is one skills.apply (all or none, with the skills that join another: skill-merge.js); with no skills yet a blank box is ready, so Edit adds a first skill.
// ctx = { persona, reader (the live persona's name; the name already stored), command(type, payload) → result, done() after a save, cancel(), doc, save, copy, readFile }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { skillDraftRow, savedChanges } from './skill-draft-row.js';
import { mergeProblem } from './skill-merge.js';
import { skillsExport } from './skills-export.js';
import { skillsImport } from './skills-import.js';
import { writeId } from './write-id.js';

/** → the window's body for `skills` (the skill meters of selectYou, which keep the fields the form edits). */
export function skillsEditor(skills = [], ctx = {}) {
  const saved = Array.isArray(skills) ? skills : [];
  const list = h('div', { class: 'you-edit-rows' }, saved.map(skill => skillDraftRow(skill, { others: saved.filter(other => other.id !== skill.id).map(other => ({ id: other.id, name: other.name })) })));
  const msg = h('p', { class: 'you-msg', role: 'alert' });
  const rows = () => [...list.querySelectorAll('.you-edit-row')];
  const addBlank = () => list.appendChild(skillDraftRow(null, { onRemove: () => { if (!rows().length) addBlank(); } }));
  if (!saved.length) addBlank();
  // (the persona's name goes in with a save, so a line naming the reader finds them: skills.apply stores it)
  const persona = String(ctx.persona ?? '').trim().slice(0, 40);
  const named = () => (persona && persona !== ctx.reader ? { reader: persona } : {});
  const blocked = () => { const c = savedChanges(rows(), saved); return c.skills.length || c.remove.length || c.merge ? 'Save or cancel the changes above first, then import.' : ''; };
  const save = async () => {
    const change = savedChanges(rows(), saved);
    const reader = named();
    if (!change.skills.length && !change.remove.length && !change.merge && !reader.reader) { ctx.cancel?.(); return; }
    const problem = mergeProblem(rows());
    if (problem) { msg.textContent = problem; return; }
    const result = await ctx.command?.('skills.apply', { write: writeId(), ...change, ...reader });
    if (result?.ok === false) { msg.textContent = result.message ?? 'That did not save.'; return; }
    ctx.done?.();
  };
  return h('div', { class: 'you-edit-window', dataset: { part: 'skills-edit' } },
    h('p', { class: 'you-note' }, 'Change a skill, add one, or remove one, then Save. Nothing changes until you do.'),
    skillsExport(saved, ctx),
    list,
    h('div', { class: 'you-acts you-acts-start' }, button({ label: 'Add a skill', className: 'you-add-go', onClick: addBlank })),
    msg,
    h('div', { class: 'you-acts you-foot' },
      button({ label: 'Cancel', className: 'you-cancel', onClick: () => ctx.cancel?.() }),
      button({ label: 'Save', tone: 'primary', className: 'you-save', onClick: save })),
    skillsImport(saved, { ...ctx, blocked, named }));
}

// The Skills Edit sheet's body: one row per skill (every field the reader edits) and the Add form under them. The sheet is the one Edit for all
// the You tab's skills. ctx = { command(type, payload) → result, done() }.
import { h } from '../../kit/dom.js';
import { skillEditRow } from './skill-edit-row.js';
import { skillAddForm } from './skill-add-form.js';

/** → the sheet's body for `skills` (the skill meters of selectYou, which keep the fields the form edits). */
export function skillsEditSheet(skills = [], ctx = {}) {
  return h('div', { class: 'you-edit-sheet', dataset: { part: 'skills-edit' } },
    (Array.isArray(skills) ? skills : []).map(skill => skillEditRow(skill, ctx)),
    skillAddForm(ctx));
}

// Export in the Skills Edit window: the skills as a small .json file, or "Copy as text" (one skill per line), to carry them to a new chat.
// ctx = { doc, save(name, text), copy(text) → Promise<boolean> } (the browser's own by default).
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { skillsToJson, skillsToText } from '../../../modules/skills/transfer-format.js';
import { copyText, downloadText } from './skill-files.js';

/** → the Export row for `skills` (the saved skills, as the You tab shows them). */
export function skillsExport(skills, ctx = {}) {
  const doc = ctx.doc ?? globalThis.document;
  const save = ctx.save ?? ((name, text) => downloadText(doc, name, text));
  const copy = ctx.copy ?? (text => copyText(doc, text));
  const note = h('span', { class: 'you-note', role: 'status' });
  const none = !(skills ?? []).length;
  return h('div', { class: 'you-xrow', dataset: { part: 'skills-export' } },
    button({ label: 'Export file', className: 'you-xfile', disabled: none, onClick: () => { save('story-suite-skills.json', skillsToJson(skills)); note.textContent = 'Saved as story-suite-skills.json.'; } }),
    button({ label: 'Copy as text', className: 'you-xtext', disabled: none, onClick: async () => { note.textContent = (await copy(skillsToText(skills))) ? 'Copied: one skill a line.' : 'Could not copy here.'; } }),
    note);
}

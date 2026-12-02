// Import in the Skills Edit window: a .json file Export wrote, or pasted lines. "Preview" shows what would be added or changed (the same name is an
// update); only "Apply" writes, as one skills.apply. ctx = { command(type, payload) → result, done(), readFile(file) → Promise<text> }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { parseSkills } from '../../../modules/skills/transfer-parse.js';
import { mergeSkills } from '../../../modules/skills/transfer-merge.js';
import { readFileText } from './skill-files.js';
import { writeId } from './write-id.js';

const lines = merge => [
  ...merge.adds.map(name => `Add: ${name}`),
  ...merge.updates.map(item => `Update: ${item.name} (${item.changes.join(', ')})`),
  ...merge.same.map(name => `Unchanged: ${name}`),
];

/** → the Import box for `skills` (the saved skills, as the You tab shows them). */
export function skillsImport(skills, ctx = {}) {
  const readFile = ctx.readFile ?? readFileText;
  const text = h('textarea', { class: 'you-paste', rows: '4', placeholder: 'Archery — Expert 62/100 — straining — bow and sling', 'aria-label': 'Skills to import' });
  const file = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', 'aria-label': 'Skills file' });
  const preview = h('ul', { class: 'you-preview', 'aria-live': 'polite' });
  const msg = h('p', { class: 'you-msg', role: 'alert' });
  const apply = button({ label: 'Apply', tone: 'primary', className: 'you-iapply', disabled: true, onClick: () => send() });
  apply.disabled = true;
  let entries = [];
  const show = (items, problems) => {
    preview.replaceChildren(...items.map(line => h('li', null, line)));
    msg.textContent = problems.join(' ');
  };
  function check() {
    const read = parseSkills(text.value);
    const merge = mergeSkills(skills, read.skills);
    const problems = [...read.problems, ...merge.problems];
    entries = merge.problems.length ? [] : merge.entries;
    apply.disabled = entries.length === 0;
    show(lines(merge), problems);
    if (!entries.length && !problems.length && merge.same.length) msg.textContent = 'Nothing would change.';
  }
  text.addEventListener('input', () => { entries = []; apply.disabled = true; preview.replaceChildren(); msg.textContent = ''; });
  async function send() {
    const held = ctx.blocked?.() ?? '';
    if (held) { msg.textContent = held; return; }
    const result = await ctx.command?.('skills.apply', { write: writeId(), skills: entries, ...(ctx.named?.() ?? {}) });
    if (result?.ok === false) { msg.textContent = result.message ?? 'That did not import.'; return; }
    ctx.done?.();
  }
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    text.value = await readFile(chosen);
    check();
  });
  return h('div', { class: 'you-import', dataset: { part: 'skills-import' } },
    h('h4', { class: 'you-sct' }, 'Import'),
    h('p', { class: 'you-note' }, 'Choose a skills file, or paste one skill a line. Nothing is added until you press Apply.'),
    file, text,
    h('div', { class: 'you-acts' }, button({ label: 'Preview', className: 'you-ipreview', onClick: check }), apply),
    preview, msg);
}

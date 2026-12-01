// One prompt block's box: a header (module · title, "default" or "edited", its size in tokens), the stale notice, the text, the fixed line the code reads
// under it, and the buttons. A changed block is open for editing; another opens with Edit. A format line alone is greyed and has no Edit.
import { h } from '../../kit/dom.js';
import { renderStaleNotice } from './stale-notice.js';

// "How feelings are judged" reads "NPC State · how feelings are judged"; the card's own fields keep their names.
const heading = (group, row) => `${group.title} · ${group.module === 'card' ? row.title.replace(/^Card: /, '') : row.title.charAt(0).toLowerCase() + row.title.slice(1)}`;

function stateWords(row) {
  if (row.readOnly) return 'the code reads this';
  if (row.pinned) return 'default · this chat only';
  if (!row.overridden) return 'default';
  return row.source === 'chat' ? 'edited · this chat only' : 'edited';
}

// What Reset does in the chosen scope, as its label and tooltip: what is sent next is not always the built-in text.
function resetWords(row, scope) {
  if (scope === 'chat' && row.source === 'chat' && row.hasGlobal) return ['Use all-chats text', 'Remove this chat\'s text; your all-chats text applies'];
  if (scope === 'chat' && row.source === 'global') return ['Reset to default', 'Use the built-in text in this chat only'];
  return ['Reset to default', 'Put the built-in text back'];
}

const fixedLine = (label, text) => h('div', { class: 'pb-fmt' }, h('small', label), h('code', text));

const button = (label, onClick, extra = {}) => h('button', { type: 'button', ...extra, class: ['btn2', extra.class], onClick }, label);

function editorParts(row, state, title, values) {
  const scope = state.scope?.[row.id] ?? (row.source === 'chat' ? 'chat' : 'global');
  const draft = Object.hasOwn(state.draft ?? {}, row.id) ? state.draft[row.id] : row.raw;
  const box = h('textarea', { class: 'pb-ta', rows: String(Math.min(12, Math.max(2, Math.ceil(draft.length / 95)))), spellcheck: 'false', 'aria-label': title, title: values || null, value: draft });
  box.addEventListener('input', () => state.type(row.id, box.value));
  const chatOnly = h('input', { type: 'checkbox', checked: scope === 'chat', 'aria-label': 'This chat only' });
  chatOnly.addEventListener('change', () => state.setScope(row.id, chatOnly.checked ? 'chat' : 'global'));
  const [resetLabel, resetTitle] = resetWords(row, scope);
  const acts = h('div', { class: 'pb-acts' },
    button('Save', () => { state.type(row.id, box.value); state.save(row.id, scope); }, { class: 'pri', disabled: state.busy }),
    button(resetLabel, () => state.reset(row.id, scope), { disabled: state.busy || row.source === 'default', title: resetTitle }),
    button('Show default', () => state.toggleDefault(row.id), { 'aria-expanded': state.showing?.[row.id] ? 'true' : 'false' }),
    !row.overridden && button('Close', () => state.setOpen(null), { dataset: { dismiss: 'editor' } }),
    h('label', { class: 'pb-scope' }, chatOnly, h('span', 'This chat only')));
  return { box, acts };
}

/** The box of `row` in `group` ({ module, title }). */
export function renderBlockRow(row, state, group) {
  const title = heading(group, row);
  const editing = !row.readOnly && (row.overridden || state.open === row.id);
  const values = row.tokenNames.length ? `${row.tokenNames.map(name => `[[${name}]]`).join(' and ')}: filled in by the code.` : '';
  const editor = editing ? editorParts(row, state, title, values) : null;
  const note = state.notes?.[row.id];
  return h('div', { class: ['pb-blk', row.readOnly && 'pb-format'], dataset: { block: row.id, key: `prompt.${row.id}` } },
    h('div', { class: 'pb-bh' },
      h('span', title),
      h('small', { class: row.overridden ? 'pb-ed' : null }, row.overridden && h('i', { class: 'pb-dot', title: 'Changed from the built-in text' }), `${stateWords(row)} · ${row.tokens} tokens`)),
    h('div', { class: 'pb-body' },
      row.stale ? renderStaleNotice(row, state) : null,
      row.readOnly ? fixedLine('Format the code reads (fixed)', row.text) : editor?.box ?? h('div', { class: 'pb-ta pb-read' }, row.text),
      editing && state.showing?.[row.id] ? h('div', { class: 'pb-default' }, h('small', 'Built-in text'), h('div', null, row.defaultRaw), values ? h('small', null, values) : null) : null,
      row.format ? fixedLine('Format the code reads (fixed)', row.format) : null,
      note ? h('p', { class: 'pb-said', role: 'status' }, note) : null,
      row.readOnly ? null : editor?.acts ?? h('div', { class: 'pb-acts' }, button('Edit', () => state.setOpen(row.id), { 'aria-expanded': 'false' }))));
}

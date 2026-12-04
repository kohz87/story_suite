// One prompt block's box: a header (module · title, "default" or "edited", its size in tokens), the stale notice, the text, the fixed line the code reads
// under it, and Edit, which opens the text in the edit window. A format line alone is greyed and has no Edit.
import { h } from '../../kit/dom.js';
import { renderStaleNotice } from './stale-notice.js';
import { openBlockWindow } from './block-window.js';

// "How feelings are judged" reads "NPC State · how feelings are judged"; the card's own fields keep their names.
const heading = (group, row) => `${group.title} · ${group.module === 'card' ? row.title.replace(/^Card: /, '') : row.title.charAt(0).toLowerCase() + row.title.slice(1)}`;

function stateWords(row) {
  if (row.readOnly) return 'the code reads this';
  if (row.pinned) return 'default · this chat only';
  if (!row.overridden) return 'default';
  return row.source === 'chat' ? 'edited · this chat only' : 'edited';
}

const fixedLine = (label, text) => h('div', { class: 'pb-fmt' }, h('small', label), h('code', text));

const button = (label, onClick, extra = {}) => h('button', { type: 'button', ...extra, class: ['btn2', extra.class], onClick }, label);

/** The box of `row` in `group` ({ module, title }). */
export function renderBlockRow(row, state, group) {
  const title = heading(group, row);
  const values = row.tokenNames.length ? `${row.tokenNames.map(name => `[[${name}]]`).join(' and ')}: filled in by the code.` : '';
  const note = state.notes?.[row.id];
  return h('div', { class: ['pb-blk', row.readOnly && 'pb-format'], dataset: { block: row.id, key: `prompt.${row.id}` } },
    h('div', { class: 'pb-bh' },
      h('span', title),
      h('small', { class: row.overridden ? 'pb-ed' : null }, row.overridden && h('i', { class: 'pb-dot', title: 'Changed from the built-in text' }), `${stateWords(row)} · ${row.tokens} tokens`)),
    h('div', { class: 'pb-body' },
      row.stale ? renderStaleNotice(row, state) : null,
      row.readOnly ? fixedLine('Format the code reads (fixed)', row.text) : h('div', { class: 'pb-ta pb-read' }, row.text),
      row.format ? fixedLine('Format the code reads (fixed)', row.format) : null,
      note ? h('p', { class: 'pb-said', role: 'status' }, note) : null,
      row.readOnly ? null : h('div', { class: 'pb-acts' }, button('Edit', () => openBlockWindow(row, state, title, values), { 'aria-haspopup': 'dialog' }))));
}

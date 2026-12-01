// One prompt block's row: its title, size in tokens, a changed dot when the reader wrote it, Edit (a box, Save, Reset to default, Show default, This chat only).
// A format line is greyed, with "the code reads this", and has no Edit.
import { h } from '../../kit/dom.js';
import { renderStaleNotice } from './stale-notice.js';

const meta = row => [
  `${row.tokens} tokens`,
  row.readOnly ? 'the code reads this' : null,
  row.overridden ? (row.source === 'chat' ? 'this chat only' : 'your own text') : null,
].filter(Boolean).join(' · ');

/** The row's elements (an array: the row, then its open editor and stale notice). */
export function renderBlockRow(row, state) {
  const open = !row.readOnly && state.open === row.id;
  const head = h('div', { class: ['srow', 'pb-row', row.readOnly && 'pb-format'], dataset: { key: `prompt.${row.id}` } },
    h('span', { class: 'lb' }, h('b', row.title), h('small', meta(row))),
    h('span', { class: 'ctl' },
      row.overridden && h('span', { class: 'pb-dot', title: 'Changed from the built-in text', 'aria-label': 'Changed' }),
      row.readOnly
        ? h('span', { class: 'pb-fixed' }, 'Fixed')
        : h('button', { type: 'button', class: 'btn2', 'aria-expanded': open ? 'true' : 'false', onClick: () => state.setOpen(open ? null : row.id) }, open ? 'Close' : 'Edit')));
  if (row.readOnly) return [head, h('div', { class: 'pb-fixed-text' }, row.text)];
  if (!open) return [head, row.stale ? renderStaleNotice(row, state) : null];
  const scope = state.scope?.[row.id] ?? row.source;
  const draft = Object.hasOwn(state.draft ?? {}, row.id) ? state.draft[row.id] : row.text;
  const box = h('textarea', { class: 'txt2 pb-box', rows: '8', spellcheck: 'false', 'aria-label': row.title, value: draft });
  box.addEventListener('input', () => state.type(row.id, box.value));
  const chatOnly = h('input', { type: 'checkbox', checked: scope === 'chat' ? 'checked' : null, 'aria-label': 'This chat only' });
  chatOnly.addEventListener('change', () => state.setScope(row.id, chatOnly.checked ? 'chat' : 'global'));
  const edit = h('div', { class: 'srow pb-edit', dataset: { key: `prompt.${row.id}.edit` } },
    h('span', { class: 'lb' }, box, state.showing?.[row.id] ? h('div', { class: 'pb-default' }, h('small', 'Built-in text'), h('div', null, row.defaultText)) : null),
    h('span', { class: 'ctl' },
      h('button', { type: 'button', class: 'btn2', onClick: () => state.save(row.id, scope) }, 'Save'),
      h('button', { type: 'button', class: 'btn2', disabled: !row.overridden, title: 'Put the built-in text back', onClick: () => state.reset(row.id, scope) }, 'Reset to default'),
      h('button', { type: 'button', class: 'btn2', onClick: () => state.toggleDefault(row.id) }, 'Show default'),
      h('label', { class: 'pb-scope' }, chatOnly, ' This chat only')));
  return [head, row.stale ? renderStaleNotice(row, state) : null, edit];
}

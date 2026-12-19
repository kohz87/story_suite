// The You tab's "Lasting note" row: the lasting note on the reader's character (the greeting's start or the reader sets it, the story never does), with Edit and Clear.
// Both send the reader's own `scene.you`; there is no row without a note.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { editField, editInput } from '../../kit/edit-field.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { can } from '../../runtime/can.js';

// (as many letters as the note keeps: YOU_CHARS of modules/scene)
const MOST = 120;
const REFUSED = 'The note could not be changed.';

/** `note` = the text ('' or none: no row); ctx = { port, doc, backStack, lift?, command(type, payload), refresh() }. → the row, or null. */
export function youAlways(note, ctx = {}) {
  if (!note) return null;
  const said = h('p', { class: 'you-msg', role: 'status' });
  const send = async text => {
    const answer = await ctx.command('scene.you', { always: text });
    if (answer?.ok !== false) ctx.refresh?.();
    return answer;
  };
  const edit = () => {
    const input = editInput({ value: note, maxLength: MOST, name: 'always' });
    openEditWindow(ctx, {
      id: 'you-always', title: 'Lasting note',
      content: editField('What is always true of you', input, { hint: 'The narrator is told this in every reply, and the story cannot change it. Leave it empty to clear it.' }),
      onSave: async ({ setError }) => {
        const answer = await send(input.value.trim());
        if (answer?.ok === false) { setError(answer.message || REFUSED); return false; }
        return true;
      },
    });
  };
  const clear = async () => {
    const answer = await send('');
    if (answer?.ok === false) said.textContent = answer.message || REFUSED;
  };
  const act = (label, name, onClick) => button({ label, className: 'you-edit', ariaLabel: `${label} the lasting note`, dataset: { act: name }, onClick });
  return h('div', { class: 'you-always', dataset: { part: 'always' } },
    h('div', { class: 'you-al-text' },
      h('b', null, 'Lasting note'),
      h('p', null, note),
      h('small', null, 'The narrator is told this in every reply.')),
    can(ctx, 'scene.you') && ctx.command ? h('div', { class: 'you-al-acts' }, act('Edit', 'always-edit', edit), act('Clear', 'always-clear', clear)) : null,
    said);
}

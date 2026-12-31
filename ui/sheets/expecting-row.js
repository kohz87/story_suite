// The "With young" row of a mount (Bag), a person (dossier) or the reader's character (You): who it is by, how far along and when it is due, with Edit and Remove.
import { h } from '../kit/dom.js';
import { button } from '../kit/controls.js';
import { editField, editInput } from '../kit/edit-field.js';
import { openEditWindow } from '../kit/edit-window.js';
import { can } from '../runtime/can.js';

const REFUSED = 'It could not be changed.';
const MOST = 80;

/** The row's words: "In foal by Asta · 5 months along · due about January 8, 613". */
export function expectingWords(row) {
  const who = `${row.foal ? 'In foal' : 'Pregnant'}${row.by ? ` by ${row.by}` : ''}`;
  return [who, row.along, row.dueText ? `${row.stage === 'overdue' ? 'was due' : 'due about'} ${row.dueText}` : ''].filter(Boolean).join(' · ');
}

/** `row` a `scene.expecting` row (none: null), `named` whether its name leads; ctx = { port, doc, backStack, lift?, command(type, payload), refresh() }. → the row's element. */
export function expectingRow(row, ctx = {}, { named = false } = {}) {
  if (!row) return null;
  const said = h('p', { class: 'you-msg', role: 'status' });
  const send = async payload => {
    const answer = await ctx.command('scene.expecting', { name: row.name, ...payload });
    if (answer?.ok !== false) ctx.refresh?.();
    return answer;
  };
  const edit = () => {
    const start = { by: row.by ?? '', since: row.sinceText ?? '', due: row.dueText ?? '' };
    const inputs = Object.fromEntries(Object.entries(start).map(([name, value]) => [name, editInput({ value, maxLength: MOST, name })]));
    openEditWindow(ctx, {
      id: 'expecting', title: row.type === 'you' ? 'With young' : `${row.name}: with young`,
      content: [
        editField('By', inputs.by),
        editField('Since', inputs.since, { hint: 'A story date, or a time like 3 weeks (that long ago).' }),
        editField('Due', inputs.due, { hint: 'A story date, or a time like 5 months (from today). When only Since changes, this moves with it.' }),
      ],
      onSave: async ({ setError }) => {
        const patch = Object.fromEntries(Object.keys(start).map(name => [name, inputs[name].value.trim()]).filter(([name, value]) => value !== start[name] && (value || name === 'by')));
        if (!Object.keys(patch).length) return true;
        const answer = await send(patch);
        if (answer?.ok === false) { setError(answer.message || REFUSED); return false; }
        return true;
      },
    });
  };
  const remove = async () => {
    const answer = await send({ end: true });
    if (answer?.ok === false) said.textContent = answer.message || REFUSED;
  };
  const act = (label, name, onClick) => button({ label, className: 'you-edit', ariaLabel: `${label}: ${row.type === 'you' ? 'your' : `${row.name}'s`} pregnancy`, dataset: { act: name }, onClick });
  return h('div', { class: 'you-always', dataset: { part: 'expecting', who: row.key } },
    h('div', { class: 'you-al-text' }, h('b', null, named ? row.name : 'With young'), h('p', null, expectingWords(row))),
    can(ctx, 'scene.expecting') && ctx.command ? h('div', { class: 'you-al-acts' }, act('Edit', 'expecting-edit', edit), act('Remove', 'expecting-remove', remove)) : null,
    said);
}

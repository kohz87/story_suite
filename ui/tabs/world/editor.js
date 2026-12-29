// Opens the World editor in the shared edit window for a news item or a place and sends the changed fields as chronicle.edit / atlas.edit.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editField, editInput, editSelect, editArea } from '../../kit/edit-field.js';

const STATES = ['looming', 'ongoing', 'resolved'];

// kind → the command, the id key, and the text fields (key, label, long?) the form offers.
const KINDS = Object.freeze({
  news: { command: 'chronicle.edit', idKey: 'id', noun: 'news', fields: [['name', 'Title'], ['summary', 'What happened', true], ['state', 'State', 'state'], ['place', 'Place']] },
  place: { command: 'atlas.edit', idKey: 'place', noun: 'place', fields: [['name', 'Name'], ['kind', 'Kind'], ['region', 'Region'], ['about', 'What it is', true], ['at', 'Where it lies', 'at']] },
});

// (a text box gives back \n for a pack's \r\n: the same text)
const plain = value => String(value ?? '').replace(/\r\n?/g, '\n').trim();
const AT_HINT = 'Like 300 m east of Lockhead, or 12 km north of Thousand Sails.';
const HINT = { news: 'A blank field keeps what is there.', place: 'A blank field keeps what is there; a blank "What it is" takes yours away. The narrator is told it when you are there.' };

/** The payload of changed fields only (a blank text keeps the old one, but a blank `about` clears it); null when nothing changed. `values` and `current` are { field: text }. */
export function editPayload(kind, id, values, current) {
  const spec = KINDS[kind];
  if (!spec) return null;
  const patch = {};
  for (const [key] of spec.fields) {
    const next = plain(values[key]);
    if ((next || key === 'about') && next !== plain(current[key])) patch[key] = next;
  }
  return Object.keys(patch).length ? { [spec.idKey]: id, ...patch } : null;
}

// The way out of the record: an open world news item is marked ended. A dated happening (`thread`) has no chronicle entry, and ended news has nothing to end.
function wayOut(target, done) {
  if (target.kind !== 'news' || target.thread || target.current?.state === 'resolved') return null;
  return button({ label: 'Mark ended', className: 'ended', onClick: () => done({ id: target.id, state: 'resolved' }) });
}

// Remove, for a place the story made (`target.removable`): asked once more, then `atlas.remove`; a refusal shows the engine's reason in the window.
function removal(target, onRemove) {
  if (target.kind !== 'place' || !target.removable) return [];
  const confirm = h('div', { class: 'cfm', hidden: true }, h('b', `Remove ${target.current?.name || 'this place'}?`),
    h('small', 'It leaves the map, with the ways the story made to it. If the story goes there again, it comes back as a new place.'),
    h('span', { class: 'ctl' }, button({ label: 'Remove', tone: 'danger', className: 'remove-yes', onClick: onRemove }), button({ label: 'Keep it', onClick: () => confirm.setAttribute('hidden', '') })));
  return [button({ label: 'Remove from the map', tone: 'danger', className: 'remove', onClick: () => { confirm.removeAttribute('hidden'); confirm.scrollIntoView?.({ block: 'nearest' }); } }), confirm];
}

function control(kind, value) {
  if (kind === 'state') return editSelect({ value: STATES.includes(value) ? value : 'ongoing', options: STATES });
  if (kind === 'at') return editInput({ value: value ?? '', maxLength: 120 });
  return kind === true ? editArea({ value: value ?? '', rows: 3 }) : editInput({ value: value ?? '' });
}

/**
 * Opens the editor for `target` = { kind: 'news' | 'place', id, current: { field: text } }; ctx = { port | command, doc, backStack, refresh }.
 * Save sends only what changed (nothing is sent when nothing did). An open world news item also has Mark ended (not one with `target.thread`),
 * a place the story made (`target.removable`) Remove. Returns the window handle, or null for an unknown kind.
 */
export function openWorldEditor(ctx = {}, target) {
  const spec = KINDS[target?.kind];
  if (!spec) return null;
  const send = ctx.command ?? (ctx.port ? ctx.port.command.bind(ctx.port) : () => {});
  const current = target.current ?? {};
  const inputs = Object.fromEntries(spec.fields.map(([key, , kind]) => [key, control(kind, current[key])]));
  let win = null;
  // A refused edit (a name already taken, an entry the command cannot change) keeps the window open with the engine's reason.
  const done = async (payload, command = spec.command) => {
    const answer = payload ? await send(command, payload) : null;
    if (answer?.ok === false) {
      win.setError(String(answer.message ?? 'That change was not kept.'));
      return false;
    }
    ctx.refresh?.();
    return true;
  };
  const ended = wayOut(target, async payload => { if (await done(payload)) win.close(); });
  const form = h('div', { class: 'qsheet wsheet', dataset: { edit: target.kind, id: target.id } },
    ...spec.fields.map(([key, label]) => editField(label, inputs[key], { hint: key === 'at' ? AT_HINT : null })),
    h('p', { class: 'ew-hint' }, `${HINT[target.kind]} Changes are kept as written by you.`),
    ended,
    ...removal(target, async () => { if (await done({ place: target.id }, 'atlas.remove')) win.close(); }));
  win = openEditWindow(ctx, {
    id: 'world-editor',
    title: `Edit ${spec.noun}`,
    content: form,
    onSave: () => done(editPayload(target.kind, target.id, Object.fromEntries(spec.fields.map(([k]) => [k, inputs[k].value])), current)),
  });
  return win;
}

// Builds the Edit tracker form for the edit window: the fields that can be changed by hand (the window's Save reads `collect()`: only what changed) and Remove for a tracker this chat made.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { editField } from '../../kit/edit-field.js';

function control(f) {
  if (f.edit === 'choice') {
    const select = h('select', { class: 'ew-input ew-select' }, (f.options ?? []).map(v => h('option', { value: v, selected: v === f.raw }, v)));
    select.value = f.raw;
    return select;
  }
  const attrs = f.edit === 'number' ? { type: 'number', step: 1, ...(Number.isFinite(f.min) ? { min: f.min } : {}), ...(Number.isFinite(f.max) ? { max: f.max } : {}) } : { type: 'text', ...(Number.isFinite(f.max) ? { maxlength: f.max } : {}) };
  return h('input', { class: 'ew-input', ...attrs, value: f.raw });
}

/** Returns { fields } holding only the values that differ, or { error } naming the first number outside its limits. */
export function trackerPatch(tracker, values) {
  const fields = {};
  for (const f of tracker.fields ?? []) {
    if (!f.edit || !(f.key in values)) continue;
    const raw = String(values[f.key]).trim();
    if (f.edit === 'number') {
      const n = Number(raw);
      if (raw === '' || !Number.isInteger(n) || (Number.isFinite(f.min) && n < f.min) || (Number.isFinite(f.max) && n > f.max)) return { error: `${f.label} must be a whole number${Number.isFinite(f.max) ? ` from ${Number.isFinite(f.min) ? f.min : 0} to ${f.max}` : ''}.` };
      if (String(n) !== f.raw) fields[f.key] = n;
    } else if (raw !== f.raw) fields[f.key] = f.edit === 'text' ? values[f.key] : raw;
  }
  return { fields };
}

/**
 * Builds the form; `onRemove()` is called by its confirmed Remove button. → the root, with `collect()` (→ { fields } or { error }, as trackerPatch) and `editable` (how many fields can be changed).
 * The window's Save sends the changed fields (nothing changed: it just closes).
 */
export function trackerSheet(tracker, { onRemove } = {}) {
  const editable = (tracker.fields ?? []).filter(f => f.edit);
  const inputs = new Map(editable.map(f => [f.key, control(f)]));
  const note = h('p', { class: 'ew-hint', role: 'status' }, editable.length ? 'Changes are kept as written by you.' : 'None of this tracker’s fields can be changed by hand.');
  const confirm = h('div', { class: 'cfm', hidden: true }, h('b', `Remove ${tracker.name}?`), h('small', 'Its values leave this chat. Replies already told keep what they used.'),
    h('span', { class: 'ctl' }, button({ label: 'Remove', tone: 'danger', className: 'remove-yes', onClick: () => onRemove?.() }), button({ label: 'Keep it', onClick: () => confirm.setAttribute('hidden', '') })));
  const root = h('div', { class: 'qsheet trksheet', dataset: { tracker: tracker.id } },
    editable.map(f => { const field = editField(f.label, inputs.get(f.key)); field.dataset.field = f.key; return field; }),
    note,
    tracker.removable ? button({ label: 'Remove this tracker', tone: 'danger', className: 'remove', onClick: () => confirm.removeAttribute('hidden') }) : null,
    confirm);
  root.editable = editable.length;
  root.collect = () => trackerPatch(tracker, Object.fromEntries([...inputs].map(([key, el]) => [key, el.value])));
  return root;
}

// Renders one settings schema row (label, hint, marks and the control for its type) and groups rows into cards.
import { h } from '../kit/dom.js';
import { toggle, segmented } from '../kit/controls.js';
import { promptControl } from './prompt-row.js';
import { openTextWindow } from './text-window.js';

const TAGS = {
  merged: ['merged', 'Was set in several places before'],
  replaced: ['replaced', 'Replaces an older mechanism'],
  cost: ['cost', 'Costs an extra call or prompt space'],
  chat: ['this chat', 'Kept per chat; the rest are your defaults for every chat'],
};

/** Builds the small marks after a setting's label from tags like `merged:D4`, `cost:model call` or `chat`. */
export function tagNodes(tags = []) {
  return tags.map((tag) => {
    const [kind, detail] = String(tag).split(':');
    const known = TAGS[kind];
    if (!known) return null;
    const text = kind === 'cost' && detail ? detail : known[0];
    const klass = kind === 'replaced' ? 'merged' : kind;
    const title = detail && kind !== 'cost' ? `${known[1]} (${detail})` : known[1];
    return h('span', { class: ['tg2', klass], title }, text);
  }).filter(Boolean);
}

function parseNumber(raw) {
  const text = String(raw).trim();
  if (text === '') return null;
  const n = Number(text);
  return Number.isNaN(n) ? undefined : n;
}

function numInput(label, value, onValue) {
  const el = h('input', { type: 'number', value: value ?? '', 'aria-label': label });
  el.addEventListener('change', () => {
    const n = parseNumber(el.value);
    if (n !== undefined) onValue(n);
  });
  return el;
}

// A long text box behind its button (the mock's rows show only the button): the button opens the box in the edit window; the text is written as it changes, and when the window closes.
function behindButton(box, words, { title, emit }) {
  box.hidden = true;
  let sent = box.value;
  const send = () => { if (box.value !== sent) { sent = box.value; emit(box.value); } };
  box.addEventListener('change', send);
  const open = h('button', { type: 'button', class: 'btn2 edit-text', 'aria-haspopup': 'dialog', onClick: () => openTextWindow({ title, box, onClose: send }) }, words);
  return [open, box];
}

function controlFor(row, emit, labelId) {
  const { type, label, value, options } = row;
  const list = Array.isArray(options) ? options : [];
  if (type === 'sw') return toggle({ checked: Boolean(value), labelledBy: labelId, onChange: emit });
  if (type === 'seg') {
    return segmented({ items: list.map(o => [o, o]), value, label, className: 'sseg2', onChange: emit });
  }
  if (type === 'num') {
    return h('span', { class: 'num' }, numInput(label, value, emit), row.unit ? h('span', row.unit) : null, row.use ? h('span', { class: 'use', title: 'Used / limit' }, row.use.text) : null);
  }
  if (type === 'multi') {
    const current = { ...(value && typeof value === 'object' ? value : {}) };
    return h('span', { class: 'multi' }, Object.keys(current).map(name => h(
      'label',
      name,
      numInput(`${label}: ${name}`, current[name], (n) => { current[name] = n; emit({ ...current }); }),
    )));
  }
  if (type === 'sel') {
    const all = list.includes(value) || value === null || value === undefined ? list : [value, ...list];
    const el = h('select', { class: 'sel2', 'aria-label': label },
      all.map(o => h('option', { value: o, selected: o === value }, o)));
    el.addEventListener('change', () => emit(el.value));
    return el;
  }
  if (type === 'txt') {
    const el = h('input', { type: 'text', class: 'txt2', value: value ?? '', placeholder: '—', 'aria-label': label });
    el.addEventListener('change', () => emit(el.value));
    return el;
  }
  if (type === 'area') {
    const el = h('textarea', { class: 'txt2 area2', rows: 3, placeholder: '—', 'aria-label': label });
    el.value = value ?? '';
    return behindButton(el, 'Edit text', { title: label, emit });
  }
  if (type === 'prompt') return promptControl(row, emit);
  if (type === 'chips') {
    const on = new Set(Array.isArray(value) ? value : []);
    return h('span', { class: 'chips3' }, list.map((o) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(on.has(o)) }, o);
      b.addEventListener('click', () => {
        if (on.has(o)) on.delete(o); else on.add(o);
        b.setAttribute('aria-pressed', String(on.has(o)));
        emit(list.filter(x => on.has(x)));
      });
      return b;
    }));
  }
  if (type === 'lines') {
    const box = h('textarea', { class: 'lines-ed', hidden: true, rows: 4, 'aria-label': label, placeholder: 'One item a line: Rope, or Rope x3' }, value ?? '');
    return behindButton(box, list[0] ?? 'Edit list', { title: label, emit });
  }
  if (type === 'btn') {
    return list.map(o => h('button', { type: 'button', class: 'btn2', onClick: () => emit(o) }, o));
  }
  return h('span', { class: 'sinfo' }, value === null || value === undefined ? '' : String(value));
}

// The note under a number the engine held: its range when the answer gives one ({ min, max, step? }: "Level cap is 1-99; kept 99."), else that it was
// held (an emptied box that came back with a number says it cannot be empty).
function heldText(label, held, range) {
  const ok = Number.isFinite(range?.min) && Number.isFinite(range?.max);
  const steps = ok && Number.isFinite(range.step) && range.step > 1 ? ` in steps of ${range.step}` : '';
  return ok ? `${label} is ${range.min}-${range.max}${steps}; kept ${held}.` : `${label} was held to the range it allows; kept ${held}.`;
}

function isWide(row) {
  if (row.wide || row.type === 'txt' || row.type === 'chips' || row.type === 'prompt') return true;
  return row.type === 'seg' && Array.isArray(row.options) && row.options.join('').length > 26;
}

/**
 * Builds one `.srow` for a schema row; ctx = { onChange(key, value, row), onAction(key, label, row) }. What onChange answers is read: a refusal
 * ({ ok: false, message }) is shown under the row (a switch, choice or chip row goes back to the last value kept), and a number the store held to
 * its range ({ ok: true, value, range? }) is redrawn in the box with a note under the row saying so (with the range when the answer gives it).
 * Only the newest change's answer is applied.
 */
export function renderRow(row, ctx = {}) {
  const labelId = `sf-${row.key}`;
  const isSwitch = row.type === 'sw';
  let kept = row.value;
  let latest = 0;
  const note = h('small', { class: 'snote', role: 'alert' });
  note.hidden = true;
  const ctl = h('span', { class: 'ctl' });
  const draw = () => ctl.replaceChildren(...[controlFor({ ...row, value: kept }, emitted, labelId)].flat());
  const answered = (value, answer, mine) => {
    if (mine !== latest) return;
    const refused = answer?.ok === false;
    note.textContent = refused ? String(answer.message ?? 'That was not saved.') : '';
    note.hidden = !refused;
    if (refused) { if (row.type !== 'num' && row.type !== 'txt' && row.type !== 'multi' && row.type !== 'area' && row.type !== 'prompt') draw(); return; }
    kept = value;
    const held = Number(answer?.value);
    if (row.type === 'num' && answer?.value !== undefined && answer.value !== null && Number.isFinite(held) && held !== value) {
      kept = held;
      const box = ctl.querySelector('input');
      if (box) box.value = String(held);
      note.textContent = value === null ? `${row.label} cannot be empty; kept ${held}.` : heldText(row.label, held, answer.range);
      note.hidden = false;
    }
  };
  async function emit(value) {
    const mine = ++latest;
    let answer;
    try { answer = await ctx.onChange?.(row.key, value, row); } catch (error) { answer = { ok: false, message: String(error?.message ?? error) }; }
    answered(value, answer, mine);
  }
  const act = label => ctx.onAction?.(row.key, label, row);
  const emitted = row.type === 'btn' ? act : emit;
  ctl.replaceChildren(...[controlFor(row, emitted, labelId)].flat());
  const tags = tagNodes(row.tags);
  const el = h(
    'div',
    { class: ['srow', isWide(row) && 'wide', isSwitch && 'swrow'], dataset: { key: row.key, type: row.type } },
    h('span', { class: 'lb' }, h('b', { id: labelId, class: tags.length ? 'tagd' : null }, tags.length ? h('span', { class: 'ln' }, row.label) : row.label, tags), row.hint ? h('small', row.hint) : null),
    ctl,
    note,
  );
  if (isSwitch) {
    el.addEventListener('click', (event) => {
      const target = event.target;
      if (target && target.closest && target.closest('button,input,select,a,textarea')) return;
      const sw = el.querySelector('.sw');
      if (sw && !sw.hasAttribute('disabled')) sw.click();
    });
  }
  return el;
}

/** Builds `.sgrp` cards from rows, one per `row.group` in first-seen order, each headed by the group name. */
export function renderGroups(rows, ctx = {}) {
  const order = [];
  const byGroup = new Map();
  for (const row of rows ?? []) {
    const name = row.group ?? '';
    if (!byGroup.has(name)) { byGroup.set(name, []); order.push(name); }
    byGroup.get(name).push(row);
  }
  return order.map(name => h(
    'div',
    { class: 'sgrp' },
    name ? h('div', { class: 'gt' }, name) : null,
    byGroup.get(name).map(row => renderRow(row, ctx)),
  ));
}

// The edit window's roomy labelled fields: one label line over one control (a text box, number, choice or area), so every editor's fields look the same.
import { h } from './dom.js';

/**
 * → a `<label class="ew-field">` holding a caption (`label`), the control, and an optional hint line under it. The label wraps the control, so a tap on the caption focuses it.
 * `hint` (text or a node) is optional, drawn under the control.
 */
export function editField(label, control, { hint = null } = {}) {
  return h('label', { class: 'ew-field' },
    h('span', { class: 'ew-label' }, label),
    control,
    hint ? h('small', { class: 'ew-hint' }, hint) : null);
}

/**
 * → a single-line `<input class="ew-input">`. `type` is any input type (text, number, date, time); `value` is the first text; `onInput(value)` is called on each change of the text.
 * Options: `placeholder`, `min`, `max`, `step`, `maxLength`, `name`, `autocomplete` (set as given), `disabled`.
 */
export function editInput({ type = 'text', value = '', placeholder = null, min = null, max = null, step = null, maxLength = null, name = null, autocomplete = 'off', disabled = false, onInput = null } = {}) {
  const input = h('input', {
    class: 'ew-input', type, value: String(value ?? ''), placeholder, min, max, step, maxlength: maxLength, name, autocomplete, disabled: disabled || null,
  });
  if (onInput) input.addEventListener('input', () => onInput(input.value));
  return input;
}

/**
 * → a `<select class="ew-input">` with `options` ([value, label] pairs, or plain strings used as both) and `value` selected; `onChange(value)` runs when a choice is made.
 */
export function editSelect({ value = null, options = [], onChange = null, disabled = false } = {}) {
  const pairs = options.map(option => (Array.isArray(option) ? option : [option, option]));
  const select = h('select', { class: 'ew-input ew-select', disabled: disabled || null }, pairs.map(([optionValue, text]) => h('option', { value: String(optionValue), selected: String(optionValue) === String(value ?? '') || null }, String(text))));
  if (value !== null && pairs.some(([optionValue]) => String(optionValue) === String(value))) select.value = String(value);
  if (onChange) select.addEventListener('change', () => onChange(select.value));
  return select;
}

/**
 * → a `<textarea class="ew-input ew-area">` of `rows` lines (default 3) with `value`; `onInput(value)` runs on each change.
 * Options: `placeholder`, `maxLength`, `name`, `disabled`.
 */
export function editArea({ value = '', rows = 3, placeholder = null, maxLength = null, name = null, disabled = false, onInput = null } = {}) {
  const area = h('textarea', { class: 'ew-input ew-area', rows, placeholder, maxlength: maxLength, name, disabled: disabled || null }, null);
  area.value = String(value ?? '');
  if (onInput) area.addEventListener('input', () => onInput(area.value));
  return area;
}

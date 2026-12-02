// One editable cell of the free-form table (H17): a text or number box that commits on Enter or when it loses focus (only when the text
// changed), and on Escape goes back to what it held and stops the Escape there (the window stays open). A click inside a folding box's title
// does not fold it.

import { h } from '../../kit/dom.js';

/**
 * → an input. `value` is the text shown; `onCommit(text)` gets the typed text (trimmed) when it changed and is not blank (unless `allowBlank`).
 * `numeric` makes it a number box (only whole numbers from 1 are committed; anything else is shown back as it was).
 */
export function editCell({ label, value = '', onCommit, numeric = false, allowBlank = false, maxlength = '200', placeholder = '', className = 'be-cell', cell = null } = {}) {
  const input = h('input', { type: numeric ? 'number' : 'text', class: className, 'aria-label': label, maxlength: numeric ? null : maxlength, placeholder, min: numeric ? '1' : null, inputmode: numeric ? 'numeric' : null, dataset: cell ? { cell } : null });
  input.value = String(value);
  let was = String(value);
  const commit = () => {
    const text = input.value.trim();
    if (text === was) return;
    if (!allowBlank && !text) {
      input.value = was;
      return;
    }
    if (numeric && !(Number.isSafeInteger(Number(text)) && Number(text) >= 1)) {
      input.value = was;
      return;
    }
    // (an onCommit that answers false refuses the text: the cell shows what it held)
    if (onCommit?.(text) === false) input.value = was;
    else was = text;
  };
  // (the table shows a change made in another row of the same item: the cell takes the value without a commit)
  input.sync = text => {
    input.value = String(text);
    was = String(text);
  };
  input.addEventListener('click', event => { event.stopPropagation(); event.preventDefault(); });
  input.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      input.value = was;
      input.blur();
    }
  });
  // (a space in a group's title must not fold the box the input sits in)
  input.addEventListener('keyup', event => { event.stopPropagation(); if (event.key === ' ') event.preventDefault(); });
  input.addEventListener('change', commit);
  return input;
}

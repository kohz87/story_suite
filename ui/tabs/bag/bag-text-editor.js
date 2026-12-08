// The Bag text box (H20): a plain text box typed over a coloured copy of its text (bag-text-paint.js; another window gives its own `paint`) with
// line numbers, so the reader types
// ordinary text and sees it highlighted. The box grows with its text and the pane scrolls; a line that cannot be read is marked, and what
// is wrong is said under the text.

import { h, clear } from '../../kit/dom.js';
import { paintLine } from './bag-text-paint.js';


/**
 * → `{ el, box, paint(text, errors) }`. `text` is the starting text; `onInput(text)` gets each change. `paint` draws the copy and the
 * messages again: `errors` is `[{ line, message }]` (line numbers from 1).
 */
export function bagTextEditor({ text = '', onInput = () => {}, paint: colour = paintLine, label = 'The Bag as text' } = {}) {
  const box = h('textarea', {
    class: 'bt-box', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'soft', 'aria-label': label,
  });
  box.value = text;
  const copy = h('div', { class: 'bt-copy', 'aria-hidden': 'true' });
  const notes = h('div', { class: 'bt-notes', role: 'status' });
  const el = h('div', { class: 'bt-ed', dataset: { pane: 'text' } }, h('div', { class: 'bt-lines' }, copy, box), notes);

  function paint(now, errors = []) {
    const bad = new Set(errors.map(error => error.line));
    clear(copy);
    String(now).split('\n').forEach((raw, n) => {
      copy.appendChild(h('div', { class: bad.has(n + 1) ? 'bt-ln bad' : 'bt-ln' }, h('i', null, String(n + 1)), h('span', null, colour(raw))));
    });
    clear(notes);
    // (as the v4 mock writes it: the message alone, its example plain; the status line says Save waits)
    for (const error of errors) notes.appendChild(h('p', { class: 'bt-err' }, error.message));
  }

  box.addEventListener('input', () => onInput(box.value));
  paint(text);
  return { el, box, paint };
}

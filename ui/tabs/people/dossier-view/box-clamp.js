// The text inside a dossier box, formatted (text-nodes.js: clauses as a list, bold labels, prose in short paragraphs): a long text is clamped to a few lines; its "more" button shows only when the text really runs past the clamp, opens the whole text in place and "less" closes it. View state only. Styles: ui/css/dossier-boxes.css (.dtext, .clamped, .dmore).
import { h } from '../../../kit/dom.js';
import { formattedText } from './text-nodes.js';

/** A text longer than this many characters can run past the clamp, so it gets the clamped wrapper (the button shows only when it does overflow). */
export const CLAMP_CHARS = 100;

/** Opens or closes a clamped text: the class on its wrapper, the button's label and its aria-expanded. */
export function setOpen(wrap, open) {
  if (open) wrap.classList.add('open');
  else wrap.classList.remove('open');
  const button = wrap.querySelector('.dmore');
  if (!button) return;
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? 'less' : 'more';
  if (open) button.hidden = false;
}

/** Shows the button only while the text is cut off (or open, to close it again). Measured after layout and again when the box is resized. */
function watchOverflow(wrap, text, button) {
  if (typeof ResizeObserver === 'undefined') return;
  button.hidden = true;
  new ResizeObserver(() => {
    if (!wrap.classList.contains('open')) button.hidden = !(text.scrollHeight > text.clientHeight + 1);
  }).observe(text);
}

/** The box's text, formatted. A text longer than CLAMP_CHARS is clamped to a few lines with a "more" button when it is cut off; a list is joined with semicolons first. */
export function textBlock(text) {
  const body = Array.isArray(text) ? text.join('; ') : String(text ?? '');
  if (body.length <= CLAMP_CHARS) return formattedText(body);
  const clamped = formattedText(body);
  clamped.classList.add('clamped');
  const wrap = h('div', { class: 'dtext' }, clamped);
  const button = h('button', { type: 'button', class: 'dmore', 'aria-expanded': 'false', onClick: () => setOpen(wrap, !wrap.classList.contains('open')) }, 'more');
  wrap.appendChild(button);
  watchOverflow(wrap, clamped, button);
  return wrap;
}

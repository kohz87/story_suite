// The text inside a dossier box: a long text is clamped to a few lines with a "more" button that opens the whole text in place (and "less" closes it). View state only. Styles: ui/css/dossier-boxes.css (.dtext, .clamped, .dmore).
import { h } from '../../../kit/dom.js';

/** A text longer than this many characters is clamped; a shorter one shows in full. */
export const CLAMP_CHARS = 360;

/** Opens or closes a clamped text: the class on its wrapper, the button's label and its aria-expanded. */
function toggle(wrap, button) {
  const open = !wrap.classList.contains('open');
  if (open) wrap.classList.add('open');
  else wrap.classList.remove('open');
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? 'less' : 'more';
}

/** The box's text as a paragraph. A text longer than CLAMP_CHARS is clamped to a few lines with its "more" button; a list is joined with semicolons. */
export function textBlock(text) {
  const body = Array.isArray(text) ? text.join('; ') : String(text ?? '');
  if (body.length <= CLAMP_CHARS) return h('p', null, body);
  const wrap = h('div', { class: 'dtext' }, h('p', { class: 'clamped' }, body));
  const button = h('button', { type: 'button', class: 'dmore', 'aria-expanded': 'false', onClick: () => toggle(wrap, button) }, 'more');
  wrap.appendChild(button);
  return wrap;
}

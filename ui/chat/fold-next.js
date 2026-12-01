// The What next section under the newest reply: folded, the number of choices; open, the choices as numbered buttons. A tap puts the choice's words
// in the message box on a line of their own (the caller's onChoice does that).
import { h } from '../kit/dom.js';
import { foldSection } from './fold-section.js';

/** `{ choices, open, onToggle, onChoice(text) }` → the section, or null when the reply offers no choice. */
export function nextSection({ choices = [], open = false, onToggle, onChoice = () => {} } = {}) {
  const words = (Array.isArray(choices) ? choices : []).map(text => String(text ?? '').trim()).filter(Boolean);
  if (!words.length) return null;
  const summary = [h('span', { class: 'fold-n' }, `${words.length} ${words.length === 1 ? 'choice' : 'choices'}`)];
  const body = h('div', { class: 'chs' }, words.map((text, at) => h(
    'button',
    { type: 'button', class: 'cho', title: 'Put these words in the message box', onClick: () => onChoice(text) },
    h('span', { class: 'k' }, String(at + 1)),
    h('span', { class: 'w' }, text),
  )));
  return foldSection({ id: 'next', title: 'What next', summary, open, onToggle, body });
}

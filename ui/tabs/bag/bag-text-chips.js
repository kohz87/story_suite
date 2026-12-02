// The Bag text window's Copy, Paste and Undo all (H20): Copy puts the whole text on the clipboard; Paste reads the clipboard into the window
// (asking first, in the window, when it would replace text already there); Undo all goes back to the text the window opened with. A
// clipboard the browser refuses is said in the same line.

import { h } from '../../kit/dom.js';

/**
 * → `{ chips, ask }`: `chips` the three buttons, `ask` the line under the bar where Paste asks and the clipboard answers. `text()` reads the
 * box; `set(text)` puts text in it; `start` is the text the window opened with; `clipboard` the browser's (navigator.clipboard).
 */
export function bagTextChips({ text, set, start, clipboard = globalThis.navigator?.clipboard ?? null }) {
  const ask = h('div', { class: 'bt-ask', role: 'status', hidden: true });
  const say = (words, ...buttons) => {
    ask.replaceChildren(h('span', null, words), ...buttons);
    if (words) ask.removeAttribute('hidden'); else ask.setAttribute('hidden', '');
  };
  const chip = (label, onClick) => h('button', { type: 'button', class: 'bt-chip', onClick }, label);
  const copy = chip('Copy', async () => {
    try {
      await clipboard.writeText(text());
      say('Copied the whole Bag.');
    } catch {
      say('The browser did not let the window copy; select the text and copy it.');
    }
  });
  const paste = chip('Paste', async () => {
    let got = '';
    try {
      got = String(await clipboard.readText());
    } catch {
      say('The browser did not let the window paste; paste into the text instead.');
      return;
    }
    if (!got.trim()) { say('The clipboard is empty.'); return; }
    if (!text().trim() || text() === got) { set(got); say(''); return; }
    say('Paste replaces all the text in the window.',
      h('button', { type: 'button', class: 'bt-chip bt-yes', onClick: () => { set(got); say(''); } }, 'Replace'),
      h('button', { type: 'button', class: 'bt-chip', onClick: () => say('') }, 'Keep mine'));
  });
  const undo = chip('Undo all', () => { set(start); say(''); });
  return { chips: h('span', { class: 'bt-chips' }, copy, paste, undo), ask };
}

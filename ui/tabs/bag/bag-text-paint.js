// The colours of one line of the Bag text (H20), for the highlighted copy behind the text box: a header's brackets and ">" quiet, its root
// coloured by where it is (Carried violet, In a bag blue, Equipment amber, Left at teal) and its groups light violet; an item's name, its bars
// quiet, its count gold and its note grey. Every character of the line keeps its cell (">" shows as "›"), so the copy lines up with the text typed over it.

import { h } from '../../kit/dom.js';

const ROOTS = [['carried', 'bt-rc'], ['in ', 'bt-rb'], ['equipment', 'bt-rq'], ['left at', 'bt-rl']];

// The class of a header's first level.
function rootClass(level) {
  const text = level.trim().toLowerCase();
  return ROOTS.find(([word]) => text.startsWith(word))?.[1] ?? 'bt-cat';
}

// The parts of `text` split at `mark`, each separator with the spaces around it: ['a', ' > ', 'b'].
function around(text, mark) {
  return text.split(new RegExp(`(\\s*\\${mark}\\s*)`));
}

/** One line's text as coloured spans (`bad`: a line that cannot be read is drawn plain). A blank line is a no-break space, so it keeps its height. */
export function paintLine(raw, bad = false) {
  if (!raw) return ['\u00a0'];
  const span = (cls, text) => (text ? h('span', { class: cls }, text) : null);
  const open = raw.indexOf('[');
  const close = raw.lastIndexOf(']');
  if (!bad && raw.trim().startsWith('[') && close > open) {
    const parts = around(raw.slice(open + 1, close), '>');
    // (">" is drawn as "›", one cell wide like it, so the copy still lines up with the text box)
    const levels = parts.map((part, n) => (n % 2 ? span('bt-sep', part.replace('>', '›')) : span(n === 0 ? rootClass(part) : 'bt-cat', part)));
    return [raw.slice(0, open), span('bt-br', '['), ...levels, span('bt-br', ']'), raw.slice(close + 1)].filter(Boolean);
  }
  if (!bad && raw.includes('|')) {
    const parts = around(raw, '|');
    const cls = n => (n === 0 ? 'bt-it' : n === 2 ? 'bt-qt' : 'bt-nt');
    return parts.map((part, n) => (n % 2 ? span('bt-pp', part) : span(cls(n), part))).filter(Boolean);
  }
  return [raw];
}

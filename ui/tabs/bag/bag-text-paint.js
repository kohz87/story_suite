// The colours of one line of the Bag text (H20; H22 Bag v4), for the highlighted copy behind the text box: a header's brackets and ">"
// quiet, its root coloured by where it is (Inventory or the old Carried violet, the old Equipment or Belongings amber, Place or the old Assets teal; a root it cannot read red), its
// groups light violet, a carrier it makes ("> Leather pack | 10") bold with its number violet, and a person's or a place's number gold; an
// item's name, its bars quiet, its count gold, its note grey and a weight at its end gold; the purse line's "Purse:" amber and its amount gold. Every character of
// the line keeps its cell (">" shows as "›"), so the copy lines up with the text typed over it.

import { h } from '../../kit/dom.js';

const ROOTS = [['inventory', 'bt-rc', 2], ['carried', 'bt-rc', 1], ['equipment', 'bt-rq', 2], ['belongings', 'bt-rq', 2], ['place', 'bt-rl', 2], ['assets', 'bt-rl', 2]];

// The parts of `text` split at `mark`, each separator with the spaces around it: ['a', ' > ', 'b'].
function around(text, mark) {
  return text.split(new RegExp(`(\\s*\\${mark}\\s*)`));
}

/**
 * One line's text as coloured spans. A blank line is a no-break space, so it keeps its height. `people` (names of the companions travelling with you):
 * their Inventory is amber as their Equipment is, as the preview and the table draw it.
 */
export function paintLine(raw, people = []) {
  if (!raw) return ['\u00a0'];
  const span = (cls, text) => (text ? h('span', { class: cls }, text) : null);
  // (H25: the purse line, "Purse:" amber as Equipment is and the amount gold as a count)
  const purse = /^(\s*purse\s*:)(.*)$/i.exec(raw);
  if (purse && !raw.includes('|')) return [span('bt-rq', purse[1]), span('bt-qt', purse[2])].filter(Boolean);
  const open = raw.indexOf('[');
  const close = raw.lastIndexOf(']');
  if (raw.trim().startsWith('[') && close > open) {
    const inside = raw.slice(open + 1, close);
    const bar = inside.indexOf('|');
    const levels = around(bar < 0 ? inside : inside.slice(0, bar), '>');
    const names = levels.filter((_, n) => n % 2 === 0);
    const root = ROOTS.find(([word]) => names[0].trim().toLowerCase() === word);
    const rootCount = root ? root[2] : 1;
    // (a number on a level below the root makes that level a carrier; on the root it is a limit)
    const carrier = bar >= 0 && Boolean(root) && names.length > rootCount;
    const theirs = root?.[0] === 'inventory' && names.length > 1 && people.some(name => String(name).trim().toLowerCase() === names[1].trim().toLowerCase());
    const classOf = index => (index === 0 ? (theirs ? 'bt-rq' : root?.[1] ?? 'bt-rx') : carrier && index === names.length - 1 ? 'bt-car' : 'bt-cat');
    const parts = levels.map((part, n) => (n % 2 ? span('bt-sep', part.replace('>', '›')) : span(classOf(n / 2), part)));
    const number = bar < 0 ? [] : (() => {
      const [space, mark, rest] = /^(\s*)(\|\s*)(.*)$/.exec(inside.slice(bar)).slice(1);
      // (after a story mount's number its description grey and its age gold, as an item's note and weight are)
      const [said, ...told] = carrier ? around(rest, '|') : [rest];
      return [span('bt-pp', space + mark), span(carrier ? 'bt-plus' : 'bt-qt', said), ...told.map((part, n) => span(n % 2 ? (/^\s*age\s*:/i.test(part) ? 'bt-qt' : 'bt-nt') : 'bt-pp', part))];
    })();
    return [raw.slice(0, open), span('bt-br', '['), ...parts, ...number, span('bt-br', ']'), raw.slice(close + 1)].filter(Boolean);
  }
  if (raw.includes('|')) {
    const parts = around(raw, '|');
    const weighs = n => n === parts.length - 1 && /^\s*weight\s*:/i.test(parts[n]);
    const cls = n => (n === 0 ? 'bt-it' : weighs(n) ? 'bt-qt' : n === 2 ? 'bt-qt' : 'bt-nt');
    return parts.map((part, n) => (n % 2 ? span('bt-pp', part) : span(cls(n), part))).filter(Boolean);
  }
  return [raw];
}

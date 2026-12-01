// Builds the Your story together section: one box of rows, newest first, as [date] - [#msg] [reason] - [value]. A wide column keeps the straight columns;
// a narrow one puts the value under the reason in the same column (dossier-story.css). #msg is the message the memory was written at (NPC State's stamp), never guessed.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';

const known = n => Number.isInteger(n) && n >= 0;

/** One row: the date, a dash (left out with no date), "#msg" (left out when unknown), the reason, and "- value" when a meter move is saved with the memory (the value text is the view-model's `value`). */
export function storyRow(m) {
  const value = m.value ? String(m.value) : null;
  return h('div', { class: 'dst', dataset: { reply: known(m.reply) ? String(m.reply) : '' } },
    h('span', { class: 'dsd', title: m.date ? String(m.date) : null }, String(m.date ?? '')),
    h('i', { class: 'dsx' }, m.date ? '-' : ''),
    h('b', { class: 'dsn' }, known(m.reply) ? `#${m.reply}` : ''),
    h('p', { class: 'dsr' }, String(m.text ?? '')),
    h('span', { class: 'dsv' }, value ? [h('i', null, '-'), h('em', null, value)] : null));
}

/** Builds the section from `d.past` (newest first), or null with no memories (More › Add a memory is how the reader adds one). */
export function storyTogetherSection(d) {
  const past = (Array.isArray(d.past) ? d.past : []).filter(m => m && m.text);
  if (!past.length) return null;
  return h('section', { class: 'dsec', dataset: { section: 'story' } }, sectionHead('Your story together'), h('div', { class: 'db1 dstory' }, past.map(storyRow)));
}

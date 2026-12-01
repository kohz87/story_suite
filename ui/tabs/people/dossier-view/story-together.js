// Builds the Your story together section: one row per memory, newest first, as [date] - [#msg] [reason] - [value]. Desktop keeps the straight columns;
// the phone puts the value under the reason in the same column (dossier-sheet.css). #msg is the message the memory was written at (NPC State's stamp), never guessed.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';

const known = n => Number.isInteger(n) && n >= 0;

/** One row: the date, a dash, "#msg" (left out when unknown), the reason, and "- value" when the memory moved a meter (the value text is the view-model's `value`). */
export function storyRow(m) {
  const value = m.value ? String(m.value) : null;
  return h('div', { class: 'dst', dataset: { reply: known(m.reply) ? String(m.reply) : '' } },
    h('span', { class: 'sd' }, String(m.date ?? '')),
    h('i', { class: 'sx' }, '-'),
    h('b', { class: 'sn' }, known(m.reply) ? `#${m.reply}` : ''),
    h('p', { class: 'sr' }, String(m.text ?? '')),
    h('span', { class: 'sv' }, value ? [h('i', null, '-'), h('em', null, value)] : null));
}

/**
 * Builds the section from `d.past` (newest first), or null with no memories. opts.onAdd(), when given, adds the "+ Add a memory" button under the rows.
 */
export function storyTogetherSection(d, { onAdd } = {}) {
  const past = (Array.isArray(d.past) ? d.past : []).filter(m => m && m.text);
  if (!past.length && !onAdd) return null;
  return h('section', { class: 'dsec', dataset: { section: 'story' } }, sectionHead('Your story together'),
    past.length ? h('div', { class: 'dstory' }, past.map(storyRow)) : h('p', { class: 'fine' }, 'No memories yet.'),
    onAdd ? h('button', { type: 'button', class: 'dbtn dadd', dataset: { act: 'add-memory' }, onClick: () => onAdd() }, '+ Add a memory') : null);
}

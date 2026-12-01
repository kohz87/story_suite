// The Changes section under a reply: folded, its change chips; open, the full list by area, the "Not used" lines with their reasons, and Edit / Re-read.
import { h } from '../kit/dom.js';
import { foldSection } from './fold-section.js';
import { changeAreasOf, changeChipsOf, notUsedOf } from '../select/change-areas.js';

// One area's row: its name, then each line's words (its detail after a dot), a held-back line marked.
function areaRow({ area, lines }) {
  return h(
    'div',
    { class: 'chr', dataset: { area } },
    h('span', { class: 'chk' }, area),
    h('span', { class: 'chv' }, lines.map(row => h(
      'span',
      { class: ['chl', row.held ? 'held' : null, row.assist ? 'as' : null] },
      row.line,
      row.detail ? ` · ${row.detail}` : null,
      row.held ? ' · held back' : null,
      row.assist ? ' · Assist' : null,
    ))),
  );
}

/**
 * `{ lines, open, onToggle, onEdit, onReread }`: `lines` the reply's change lines (replyLines' shape). → the section, or null when the reply has no
 * change and nothing was left unused. `onEdit()` and `onReread()` hear the two buttons.
 */
export function changesSection({ lines = [], open = false, onToggle, onEdit = () => {}, onReread = () => {} } = {}) {
  const areas = changeAreasOf(lines);
  const unused = notUsedOf(lines);
  if (!areas.length && !unused.length) return null;
  // (folded, a section whose lines were all left unused still says so)
  const shown = changeChipsOf(lines);
  const chips = (shown.length || !unused.length ? shown : [{ tone: 'warn', text: `${unused.length} not used` }]).map(chip => h('span', { class: ['chip', chip.tone] }, chip.text));
  const body = [
    ...areas.map(areaRow),
    unused.length ? h('div', { class: 'chr warn', dataset: { area: 'Not used' } },
      h('span', { class: 'chk' }, 'Not used'),
      h('span', { class: 'chv' }, unused.map(row => h('span', { class: 'chl' }, `${row.line} · ${row.reason}`)))) : null,
    h('div', { class: 'chacts' },
      h('button', { type: 'button', class: 'ssbtn', dataset: { act: 'edit' }, onClick: () => onEdit() }, 'Edit'),
      h('button', { type: 'button', class: 'ssbtn', dataset: { act: 'reread' }, onClick: () => onReread() }, 'Re-read')),
  ];
  return foldSection({ id: 'changes', title: 'Changes', summary: chips, open, onToggle, body });
}

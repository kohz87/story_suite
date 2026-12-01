// Builds Recent pulses: what the world did lately, one line each with its roll. Kind, words and effect are plan content: a line shows them only while the plan is shown; a skipped pulse always says so.
// rows = [{ roll, kind, text, effect, skipped }] (the Story view's recent pulses).
import { h } from '../../kit/dom.js';

const HIDDEN = 'what it caused is part of the plan';

/** Builds the list; with no rows it says nothing has moved yet. */
export function buildRecentPulses(rows = [], { shown = false } = {}) {
  if (!rows.length) return h('section', { class: 'grecent', dataset: { card: 'recent-pulses' } }, h('div', { class: 'gsh' }, 'Recent pulses'), h('p', { class: 'fine' }, 'Nothing has moved yet.'));
  return h('section', { class: 'grecent', dataset: { card: 'recent-pulses' } }, h('div', { class: 'gsh' }, 'Recent pulses'),
    h('div', { class: 'gevents' }, rows.map(row => {
      const open = shown || row.skipped === true;
      return h('div', { class: ['gevent', row.skipped ? 'skip' : null].filter(Boolean).join(' ') },
        h('span', null, h('b', null, open ? row.kind ?? '' : 'Rolled'), h('small', null, open ? (row.text ?? '') + (shown && row.effect ? ` · ${row.effect}` : '') : HIDDEN)),
        h('span', { class: 'gevent-date' }, row.skipped ? 'skipped' : (open || row.roll == null ? String(row.roll ?? '—') : '?')));
    })));
}

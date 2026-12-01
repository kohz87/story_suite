// Builds Recent pulses: what the world did lately, one line each with its die. What a pulse was is plan content: it is named only while the director's plan is shown (a skipped pulse always says why).
// rows = [{ roll, kind, text, effect, skipped }] (the Story view's recent pulses).
import { h } from '../../kit/dom.js';

function line(row, shown) {
  const named = shown || row.skipped === true;
  const words = named ? (row.text || row.kind || 'Nothing stirred') : 'A pulse';
  const note = [named && !row.skipped && row.roll != null ? `rolled ${row.roll}` : '', shown && row.effect ? row.effect : '', named ? '' : 'show the director’s plan on Story to read it'].filter(Boolean).join(' · ');
  return h('div', { class: ['gline', row.skipped ? 'skip' : null].filter(Boolean).join(' ') },
    h('span', null, words, note ? h('small', null, ` · ${note}`) : null),
    h('span', { class: 'gside-note' }, row.skipped ? 'quiet' : 'happened'));
}

/** Builds the box; with no rows it says nothing has moved yet. */
export function buildRecentPulses(rows = [], { shown = false } = {}) {
  return h('div', { class: 'gbox gevl', dataset: { card: 'recent-pulses' } },
    rows.length ? rows.map(row => line(row, shown)) : h('p', { class: 'ghint' }, 'Nothing has moved yet.'));
}

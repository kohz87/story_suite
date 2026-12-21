// The Rolls section under a reply: folded, one coloured chip per roll (green success or great, amber at a cost, red failure); open, each roll's working.
import { h } from '../kit/dom.js';
import { foldSection } from './fold-section.js';

/** `{ rolls: rollsOf(...) rows, open, onToggle }` → the section, or null when the reply has no rolls. */
export function rollsSection({ rolls = [], open = false, onToggle } = {}) {
  if (!Array.isArray(rolls) || !rolls.length) return null;
  const chips = rolls.map(roll => h('span', { class: ['chip', roll.tone] }, roll.line));
  const body = rolls.map(roll => h(
    'div',
    { class: ['roll', roll.tone], dataset: { band: roll.band } },
    h('b', `${roll.who} · ${roll.what}`),
    roll.against ? h('span', { class: 'roll-d' }, roll.against) : null,
    roll.unrolled
      ? h('span', { class: 'roll-w' }, `${roll.sum} → `, h('span', { class: 'roll-r' }, roll.word))
      : h('span', { class: 'roll-w' }, `${roll.sum} `, h('b', String(roll.total)), ' → ', h('span', { class: 'roll-r' }, roll.word)),
    roll.note ? h('span', { class: 'roll-n' }, roll.note) : null,
  ));
  return foldSection({ id: 'rolls', title: 'Rolls', summary: chips, open, onToggle, body });
}

// Builds the Arcs list: each arc with its status and pace, an Edit button, and + New arc. Arc titles and beat lines are plan content, so they sit behind the spoiler switch.
// arcs = [{ id, title, status ('active' | 'planned' | 'done'), pace ('slow' | 'normal' | 'fast'), done, total, next }]; ctx = { shown, command(name, payload), onEdit(arc) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { spoilerGate } from './spoiler-gate.js';

const STATUS = Object.freeze({ active: ['g', 'Active'], planned: ['', 'Planned'], done: ['', 'Done'] });
const PACE = Object.freeze({ slow: 'Pace: Slow', normal: 'Pace: Normal', fast: 'Pace: Fast' });

function arcRow(arc, ctx) {
  const [tone, word] = STATUS[arc.status] ?? STATUS.planned;
  const line = `beat ${arc.done ?? 0} of ${arc.total ?? 0}${arc.next ? ` · next: ${arc.next}` : ''}`;
  return h('div', { class: 'garc', dataset: { arc: String(arc.id ?? '') } },
    spoilerGate(ctx.shown === true, () => h('div', { class: 'garc-text' }, h('b', null, arc.title ?? ''), h('small', null, line)), { label: 'Arc hidden' }),
    h('div', { class: 'garc-meta' },
      h('span', { class: ['pill2', tone].filter(Boolean).join(' ') }, word),
      h('span', { class: 'pill2' }, PACE[arc.pace] ?? PACE.normal),
      button({ label: 'Edit', dataset: { act: 'arc-edit-one' }, onClick: () => ctx.onEdit?.(arc) })));
}

/** Builds the Arcs section: the rows (or a plain "no arcs yet") and the + New arc button. */
export function buildArcsList(arcs = [], ctx = {}) {
  const rows = arcs.length ? arcs.map(arc => arcRow(arc, ctx)) : [h('p', { class: 'fine' }, 'No arcs yet.')];
  return h('section', { class: 'garcs', dataset: { card: 'arcs' } }, ...rows,
    h('div', { class: 'gplan-acts' }, button({ label: '+ New arc', dataset: { act: 'arc-new' }, onClick: () => ctx.command?.('arc.new', {}) })));
}

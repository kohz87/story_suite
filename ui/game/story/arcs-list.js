// Builds the Arcs list: each arc with its beats, its status and, on the running arc, Edit. Arc titles and beat lines are plan content, so they sit behind the spoiler switch.
// arcs = [{ id, title, status ('Active' | 'Ended'), active, done, total, next }]; ctx = { shown, onEdit(arc) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { spoilerGate } from './spoiler-gate.js';

function arcRow(arc, ctx) {
  const line = `beat ${arc.done ?? 0} of ${arc.total ?? 0}${arc.next ? ` · next: ${arc.next}` : ''}`;
  return h('div', { class: ['garc', arc.active ? null : 'over'].filter(Boolean).join(' '), dataset: { arc: String(arc.id ?? '') } },
    spoilerGate(ctx.shown === true, () => h('div', { class: 'garc-text' }, h('b', null, arc.title ?? ''), h('small', null, line)), { label: 'Arc hidden' }),
    h('div', { class: 'garc-meta' },
      h('span', { class: arc.active ? 'pill2 g' : 'pill2' }, arc.status),
      arc.active ? button({ label: 'Edit', className: 'gbtn', dataset: { act: 'arc-edit-one' }, onClick: () => ctx.onEdit?.(arc) }) : null));
}

/** Builds the Arcs rows, or a plain "no arcs yet". */
export function buildArcsList(arcs = [], ctx = {}) {
  return h('div', { class: 'garcs', dataset: { card: 'arcs' } }, arcs.length ? arcs.map(arc => arcRow(arc, ctx)) : h('div', { class: 'gbox' }, h('p', { class: 'ghint' }, 'No arcs yet.')));
}

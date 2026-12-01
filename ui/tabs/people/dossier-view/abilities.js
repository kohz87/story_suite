// Builds the What they can do section: one row per ability with its rank word when it has one, and its bar and "value / max" when it has a number.
// The rows come from the view-model's `abilities` (a name, and optionally rank, value and max); a dossier with none has no section.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';

const num = n => (Number.isFinite(Number(n)) && n !== null && n !== '' ? Number(n) : null);

/** The bar's share in percent (0..100) of value over max; null when either is missing or max is not above zero. */
export function abilityShare(value, max) {
  const v = num(value);
  const m = num(max);
  if (v === null || m === null || m <= 0) return null;
  return Math.max(0, Math.min(100, (v / m) * 100));
}

function abilityRow(a) {
  const share = abilityShare(a.value, a.max);
  return h('div', { class: 'dab', dataset: { ability: String(a.name ?? '') } },
    h('span', { class: 'dabn' }, String(a.name ?? '')),
    a.rank ? h('span', { class: 'dabr' }, String(a.rank)) : null,
    share === null ? null : h('i', { class: 'dabb' }, h('em', { style: { width: `${share}%` } })),
    share === null ? null : h('span', { class: 'dabv' }, `${num(a.value)} / ${num(a.max)}`));
}

/** The section for `d`, or null when it has no ability rows. */
export function abilitiesSection(d) {
  const rows = (Array.isArray(d.abilities) ? d.abilities : []).filter(a => a && a.name);
  if (!rows.length) return null;
  return h('section', { class: 'dsec', dataset: { section: 'abilities' } }, sectionHead('What they can do'), h('div', { class: 'dabs' }, rows.map(abilityRow)));
}

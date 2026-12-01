// Builds the What they can do section: one box with a row per ability: its name, its rank word when it has one, and its bar and "value / max" when it has a number.
// An ability with no rank and no number shows its one-line description. The rows come from the view-model's `abilities`; a dossier with none has no section.
import { h } from '../../../kit/dom.js';
import { sectionHead, sectionTitles } from './blocks.js';

const num = n => (n !== null && n !== '' && Number.isFinite(Number(n)) ? Number(n) : null);

/** The bar's share in percent (0..100) of value over max; null when either is missing or max is not above zero. */
export function abilityShare(value, max) {
  const v = num(value);
  const m = num(max);
  if (v === null || m === null || m <= 0) return null;
  return Math.max(0, Math.min(100, (v / m) * 100));
}

function abilityRow(a) {
  const share = abilityShare(a.value, a.max);
  const plain = share === null && !a.rank;
  return h('div', { class: ['dab', plain ? 'plain' : null], dataset: { ability: String(a.name ?? '') } },
    h('span', { class: 'dabn' }, String(a.name ?? '')),
    a.rank ? h('span', { class: 'dabr' }, String(a.rank)) : null,
    share === null ? null : h('i', { class: 'dabb' }, h('em', { style: { width: `${share}%` } })),
    share === null ? null : h('span', { class: 'dabv' }, `${num(a.value)} / ${num(a.max)}`),
    plain && a.line ? h('span', { class: 'dabl' }, String(a.line)) : null);
}

/** The section for `d`, or null when it has no ability rows. */
export function abilitiesSection(d) {
  const rows = (Array.isArray(d.abilities) ? d.abilities : []).filter(a => a && a.name);
  if (!rows.length) return null;
  return h('section', { class: 'dsec', dataset: { section: 'abilities' } }, sectionHead(sectionTitles(d).can), h('div', { class: 'db1 dabs' }, rows.map(abilityRow)));
}

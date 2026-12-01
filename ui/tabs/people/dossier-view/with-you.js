// Builds the With you section: a tile per meter (its value, its last counted change, a bar), the reader's own feelings beyond the four, the Between you sentence and the stage (Bonded, with the next step).
import { h } from '../../../kit/dom.js';
import { FEELING_KEYS } from '../../../kit/ring.js';
import { sectionHead, factBox } from './blocks.js';

const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : '');
const signed = n => (n > 0 ? `+${n}` : String(n));
const clampPct = n => Math.max(0, Math.min(100, Number(n) || 0));

/** The last change to `meter` that was not held back (the day's allowance), as a signed number; null when none. */
export function lastChange(changes = [], meter) {
  const hit = (Array.isArray(changes) ? changes : []).find(c => c && c.meter === meter && !c.heldBack && Number.isFinite(c.delta) && c.delta !== 0);
  return hit ? hit.delta : null;
}

/** The stage line: its word ("Bonded"), then "next …" when the stage names a next step. Null without a stage. */
export function stageLine(stage) {
  if (!stage?.now) return null;
  return h('p', { class: 'dstage' }, h('b', null, stage.now), stage.next ? h('span', null, ` · next ${stage.next}`) : null);
}

function tile(key, i, value, delta, pct, label = cap(key)) {
  return h('div', { class: ['dmt', `f${i}`], dataset: { meter: key } }, h('span', null, label),
    h('b', null, String(value), delta === null ? null : h('em', null, signed(delta))),
    h('i', null, h('u', { style: { width: `${pct}%` } })));
}

/**
 * Builds the section for `d` (the four built-in meters on -100..+100 and any extra meters on their own range), or null for a dossier with no meters.
 * `d.toward` (NPC State's summary of who the reader is to them) is the Between you sentence.
 */
export function withYouSection(d, { youName = 'you' } = {}) {
  const meters = d.meters ?? {};
  const built = FEELING_KEYS.map((key, i) => {
    const value = Number(meters[key]) || 0;
    return tile(key, i, value, lastChange(d.changes, key), clampPct(value));
  });
  const extra = (Array.isArray(d.extraMeters) ? d.extraMeters : []).map((m, j) => {
    const low = Number(m.min) || 0;
    const span = (Number(m.max) || 0) - low;
    const pct = span > 0 ? clampPct(((Number(m.value) || 0) - low) / span * 100) : 0;
    return tile(m.key, FEELING_KEYS.length + j, Number(m.value) || 0, null, pct, m.label ?? cap(m.key));
  });
  const stage = stageLine(d.stage);
  // (a dossier with no meter record, no extra meter and no stage has nothing to say here)
  if (!d.meters && !extra.length && !stage) return null;
  return h('section', { class: 'dsec', dataset: { section: 'with' } },
    sectionHead(`With ${youName}`),
    h('div', { class: 'dmets' }, built, extra),
    factBox('Between you', d.toward ?? null, { className: 'dbtw' }),
    stage);
}

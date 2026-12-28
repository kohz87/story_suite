// Builds the With you section: a tile per meter (its value, its last counted change, a track with a dot), the reader's own feelings beyond the four, and the Between you box:
// NPC State's sentence on who the reader is to them, the last recorded reason, and the stage (Bonded 3/5).
import { h } from '../../../kit/dom.js';
import { FEELING_KEYS } from '../../../kit/ring.js';
import { sectionHead } from './blocks.js';
import { textModel } from './text-model.js';
import { formattedText } from './text-nodes.js';

const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : '');
const signed = n => (n > 0 ? `+${n}` : String(n));
const clampPct = n => Math.max(0, Math.min(100, Number(n) || 0));
const sentence = text => (/[.!?…”"]$/.test(text) ? text : `${text}.`);

/** The last change to `meter` that was not held back (the day's allowance), as a signed number; null when none. */
export function lastChange(changes = [], meter) {
  const hit = (Array.isArray(changes) ? changes : []).find(c => c && c.meter === meter && !c.heldBack && Number.isFinite(c.delta) && c.delta !== 0);
  return hit ? hit.delta : null;
}

/** The stage pill: the stage word, "3/5" when its place on the ladder is known, with the next step as its tooltip. Null without a stage. */
export function stagePill(stage) {
  if (!stage?.now) return null;
  const place = Number.isInteger(stage.at) && Number.isInteger(stage.of) ? ` ${stage.at}/${stage.of}` : '';
  const next = stage.next ? `Next: ${stage.next}${stage.needs ? ` (needs ${stage.needs})` : ''}` : null;
  return h('span', { class: 'dstage', title: next }, `${stage.now}${place}`);
}

// A built-in meter runs -100..+100, so all four share one two-sided track: zero is marked in the middle, the fill runs from there to the dot,
// and the dots of the four tiles compare in their numbers' order.
function track(value) {
  const pct = clampPct((value + 100) / 2);
  return h('i', { class: 'two' }, h('s', { style: { left: `${Math.min(50, pct)}%`, width: `${Math.abs(pct - 50)}%` } }), h('u', { style: { left: `${pct}%` } }));
}

// A value with the part-point gathered on it: 36 and 0.75 read 36.75.
const withPart = (value, part) => (Number.isFinite(part) ? Math.round((value + part) * 100) / 100 : value);

function tile(key, i, value, delta, bar, label = cap(key), word = null) {
  return h('div', { class: ['dmt', `f${i % 4}`], dataset: { meter: key } }, h('span', null, label),
    h('b', null, String(value), delta === null ? null : h('em', null, signed(delta))),
    bar,
    word ? h('small', null, word) : null);
}

/** Between you keeps its "Last:" in plain text, as the design has it. */
const PLAIN = { labels: false };

function betweenBox(d) {
  const last = (Array.isArray(d.changes) ? d.changes : []).find(c => c && !c.heldBack && c.why);
  const words = [d.toward ? sentence(d.toward) : null, last ? `Last: ${sentence(last.why)}` : null].filter(Boolean).join(' ');
  const pill = stagePill(d.stage);
  if (!words && !pill) return null;
  const model = words ? textModel(words, PLAIN) : null;
  const inline = Boolean(pill && model && model.as === 'paragraphs' && model.items.length === 1);
  const body = words ? formattedText(words, inline ? pill : null, PLAIN) : null;
  return h('div', { class: 'db1 dbtw' }, h('div', { class: 'bl' }, 'Between you'), h('div', { class: 'dbtwt' }, body, pill && !inline ? h('p', null, pill) : null));
}

/**
 * Builds the section for `d` (the four built-in meters on -100..+100 and any extra meters on their own range), or null for a dossier with no meters.
 */
export function withYouSection(d) {
  const meters = d.meters ?? {};
  const built = FEELING_KEYS.map((key, i) => {
    const value = Number(meters[key]) || 0;
    return tile(key, i, withPart(value, d.meterParts?.[key]), lastChange(d.changes, key), track(value), cap(key), d.axisStages?.[key] ?? null);
  });
  const extra = (Array.isArray(d.extraMeters) ? d.extraMeters : []).map((m, j) => {
    const low = Number(m.min) || 0;
    const span = (Number(m.max) || 0) - low;
    const pct = span > 0 ? clampPct(((Number(m.value) || 0) - low) / span * 100) : 0;
    return tile(m.key, FEELING_KEYS.length + j, Number(m.value) || 0, null, h('i', null, h('u', { style: { left: `${pct}%` } })), m.label ?? cap(m.key), m.stage ?? null);
  });
  // (a dossier with no meter record, no extra meter and no stage has nothing to say here)
  if (!d.meters && !extra.length && !d.stage) return null;
  return h('section', { class: 'dsec', dataset: { section: 'with' } },
    sectionHead('With you'),
    h('div', { class: 'dmets' }, built, extra),
    betweenBox(d));
}

// Builds the Right now section: the mood word with its feeling, energy and control bars (NPC State's -3..+3 scale, drawn from the middle), then Where, Doing and the condition tags.
// A person away has no place, doing or condition of now: their last place and last sighting stand in.
import { h } from '../../../kit/dom.js';
import { sectionHead } from './blocks.js';
import { textBlock } from './box-clamp.js';

const AXES = Object.freeze([['feeling', 'Feeling', 'f0'], ['energy', 'Energy', 'f1'], ['control', 'Control', 'f2']]);
// The condition tags as the Here portrait's coloured pills (ui/css/here.css); null with none.
const conditionBox = tags => (tags?.length
  ? h('div', { class: 'db1' }, h('div', { class: 'bl' }, 'Condition'), h('div', { class: 'dcond' }, tags.map(tag => h('span', { class: `here-tag tone-${tag.tone ?? 'none'}`, dataset: { tag: tag.id } }, tag.label))))
  : null);
const filled = text => text !== null && text !== undefined && text !== '';
const box = (label, text) => (filled(text) ? h('div', { class: 'db1' }, h('div', { class: 'bl' }, label), textBlock(text)) : null);
/** A two-column grid of the boxes that have something (Right now keeps its own grid beside the mood box); null when none has. */
const grid2 = (boxes, className) => { const shown = boxes.filter(Boolean); return shown.length ? h('div', { class: ['dgrid', className] }, shown) : null; };
const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : '');
const lower = text => (text ? text[0].toLowerCase() + text.slice(1) : '');

/** A bar's fill in percent of its track: { left, width }, from the middle (0) out to the value (clamped to -3..+3, whole numbers). A zero value has no width. */
export function axisFill(value) {
  const v = Math.max(-3, Math.min(3, Math.round(Number(value) || 0)));
  const half = (Math.abs(v) / 3) * 50;
  return v >= 0 ? { left: 50, width: half } : { left: 50 - half, width: half };
}

function axisRow([key, label, cls], value) {
  const fill = axisFill(value);
  const v = Math.max(-3, Math.min(3, Math.round(Number(value) || 0)));
  return h('div', { class: ['dax', cls], dataset: { axis: key } }, h('span', null, label),
    h('i', null, h('em', { style: { left: `${fill.left}%`, width: `${fill.width}%` } }), h('u', null)),
    h('b', null, v > 0 ? `+${v}` : String(v)));
}

/** Where and Doing for `d`: the place and doing of someone here, or the last place and "last seen" for someone away. */
export function nowLines(d) {
  const now = d.now ?? {};
  const here = Object.hasOwn(now, 'where');
  return {
    where: (here ? now.where : now.lastPlace) || null,
    doing: here ? (now.doing || null) : (now.lastSeen ? `last seen ${now.lastSeen}` : null),
  };
}

/**
 * Builds the section for `d`, or null when there is nothing to show (no mood, bars, place, doing or condition).
 * The mood box has the word over its three bars; Where, Doing and Condition sit beside it.
 */
export function rightNowSection(d) {
  const { where, doing } = nowLines(d);
  const bars = d.moodBars ? AXES.map(axis => axisRow(axis, d.moodBars[axis[0]])) : [];
  const mood = d.mood || bars.length
    ? h('div', { class: 'db1 dmood' }, h('div', { class: 'bl' }, 'Mood'), d.mood ? h('p', { class: 'mw' }, cap(d.mood)) : null, bars.length ? h('div', { class: 'dbars' }, bars) : null)
    : null;
  const facts = grid2([box('Where', where), box('Doing', doing ? lower(doing) : null), conditionBox(Object.hasOwn(d.now ?? {}, 'where') ? d.now.condition : null), box('Thinking', d.now?.thought ?? null), box('Said', d.now?.said ?? null)], 'dfacts');
  const grid = grid2([mood, facts], mood ? 'dnow' : 'dnow nomood');
  return grid ? h('section', { class: 'dsec', dataset: { section: 'now' } }, sectionHead('Right now'), grid) : null;
}

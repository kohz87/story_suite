// The greeting's card before the first reply: whether it gets Set start, and the date, time and place its start line gives, which the story takes when
// the first reply is written (core/turn/chat-start.js), so the card shows them at once. Read from the greeting's text: nothing is stored.

import { resolveStartLine, startInputs } from '../../core/start-line.js';
import { lastCarrier } from '../../core/persist.js';
import { startMinutes } from '../../modules/time/tracker/time.js';
import { selectCard } from './card.js';

const KEYS = ['name', 'kind', 'region'];
const samePlace = (a, b) => Boolean(a && b) && KEYS.every(key => (a[key] ?? '') === (b[key] ?? ''));

/** `calendar`'s date and time at `minutes`, written as the card writes them. */
export function startWhen(calendar, minutes) {
  if (!Number.isInteger(minutes)) return { date: '', time: '' };
  const { scene } = selectCard({ 'director.time': { minutes, text: calendar.format(minutes) } });
  return { date: scene.date, time: scene.time };
}

/** True while the greeting (message 0, the story's) is the last message that keeps the story: no reply after it. */
export const beforeFirstReply = chat => Boolean(chat?.[0]) && !chat[0].is_user && !chat[0].is_system && lastCarrier(chat) === 0;

// What the greeting's line changes on the card: a clock set by hand stays, and so does a place set by hand (as the first reply will treat them).
function fromLine(read, text, receipts) {
  const inputs = startInputs(read);
  const found = resolveStartLine(text, inputs);
  if (!found.greeting) return {};
  const own = type => receipts.find(entry => entry.index === 0 && entry.receipt.type === type)?.receipt;
  const seeded = own('director.seed');
  const placed = own('scene.startPlace');
  const out = {};
  if (seeded || !Number.isInteger(read('director.time', {})?.minutes)) {
    const month = inputs.calendar.config.months[found.greeting.month - 1]?.name;
    Object.assign(out, startWhen(inputs.calendar, startMinutes(inputs.calendar, { ...found.greeting, month })));
  }
  const home = read('packs.start', {})?.scene?.place ?? null;
  const now = read('scene.place', {});
  const target = found.place ?? (placed ? home : null);
  if (target && (samePlace(now, home) || (placed && samePlace(now, placed.data)))) out.place = target.name;
  return out;
}

/**
 * `cards` (selectReplyLog's) with the greeting's card before the first reply marked `closed.setStart` and showing its start line's date, time and
 * place; any other chat's cards as they are. `read` the port's query, `receipts` the sdk's.
 */
export function withStartCard(cards, { read, chat = [], receipts = [] }) {
  if (!beforeFirstReply(chat) || !read('director.calendar', {}) || !read('packs.selected', {})?.world) return cards;
  return cards.map(card => (card.index === 0 && card.closed ? { ...card, closed: { ...card.closed, ...fromLine(read, String(chat[0].mes ?? ''), receipts), setStart: true } } : card));
}

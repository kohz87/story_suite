// The greeting's card while the chat's start is still to be made: whether it gets Set start, and the date, time and place its start line gives, which
// the story takes when the first reply is written (core/turn/chat-start.js), so the card shows them at once. Read from the greeting's text: nothing is stored.

import { resolveStartLine, startInputs, startUnmade } from '../../core/start-line.js';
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

const MADE = ['director.seed', 'scene.startPlace'];

/**
 * Why the greeting's start can no longer be set, in words for the reader, or '' while it can: the greeting (message 0, the story's) has no reply
 * after it, and the start was never made: no start step on its record and the first reply's line still to be read (core startUnmade).
 * `view()` gives the sdk's view; `receipts` the sdk's.
 */
export function startRefusal({ chat = [], view, receipts = [] }) {
  if (!chat?.[0] || chat[0].is_user || chat[0].is_system) return 'This chat has no greeting to hold a start.';
  if (lastCarrier(chat) !== 0) return 'The story already has a reply, so its start stays as it is.';
  if (receipts.some(entry => entry.index === 0 && MADE.includes(entry.receipt.type)) || !startUnmade(view?.())) return 'The story\'s start has already been made, so it stays as it is.';
  return '';
}

// What the greeting's line changes on the card: a place set by hand stays (as the first reply will treat it).
function fromLine(read, text) {
  const inputs = startInputs(read);
  const found = resolveStartLine(text, inputs);
  if (!found.greeting) return {};
  const month = inputs.calendar.config.months[found.greeting.month - 1]?.name;
  const out = startWhen(inputs.calendar, startMinutes(inputs.calendar, { ...found.greeting, month }));
  const home = read('packs.start', {})?.scene?.place ?? null;
  if (found.place && samePlace(read('scene.place', {}), home)) out.place = found.place.name;
  return out;
}

/**
 * `cards` (selectReplyLog's) with the greeting's card, while its start can be set, marked `closed.setStart` and showing its start line's date, time
 * and place; any other chat's cards as they are. `read` the port's query; `chat`, `view` and `receipts` as startRefusal takes them.
 */
export function withStartCard(cards, { read, chat = [], view, receipts = [] }) {
  if (!cards.some(card => card.index === 0 && card.closed) || startRefusal({ chat, view, receipts })) return cards;
  if (!read('director.calendar', {}) || !read('packs.selected', {})?.world) return cards;
  return cards.map(card => (card.index === 0 && card.closed ? { ...card, closed: { ...card.closed, ...fromLine(read, String(chat[0].mes ?? '')), setStart: true } } : card));
}

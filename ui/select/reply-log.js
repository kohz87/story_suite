// Builds each story reply's view-model from Story Block's state at that reply (sdk query `{ asOf }`): its rolls, changes, who was here, chatter
// and choices, and the newest reply's closed card. Replay == live: the state at a reply is the store's own.

import { newestTopOf } from './newest-top.js';
import { ROLLS_QUERY, rollsOf } from './rolls.js';
import { replyLines } from './chat.js';
import { isHere } from './people.js';
import { isCarrier, readRecord } from '../../core/persist.js';
import { prefixKeys } from './reply-keys.js';

const STATE = ['director.time', 'director.status', 'scene.place', 'scene.weather', 'scene.you', 'party.pc', 'party.actors', 'inventory.currency', 'inventory.wallet', 'people.list', 'scene.present'];
const METERS = ['trust', 'affection', 'desire', 'tension'];
const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value : []);

// A reader whose every question is asked of the state after reply `index`.
const readerAt = (read, index) => (name, args) => read(name, { ...(args ?? {}), asOf: index });

/** The arguments `reply.changes` takes about reply `index` beside it: `since`, the story clock after the message before (replayed, so it holds after a delete). */
export function sinceArgs(read, index) {
  if (!(index > 0)) return {};
  const minutes = read('director.time', { asOf: index - 1 })?.minutes;
  return { since: { index, minutes: Number.isInteger(minutes) ? minutes : null } };
}

function answersAt(read, index) {
  const ask = readerAt(read, index);
  const out = {};
  for (const name of STATE) out[name] = ask(name, {});
  out['reply.changes'] = ask('reply.changes', { index, ...sinceArgs(read, index) });
  out[ROLLS_QUERY] = ask(ROLLS_QUERY, { index });
  return out;
}

// Who was here at that reply: the store's people who are here (isHere: the present flag or the scene list), as slim cards.
function hereOf(answers) {
  const place = answers['scene.place']?.name ?? null;
  const present = Array.isArray(answers['scene.present']) ? answers['scene.present'].filter(name => typeof name === 'string') : null;
  return list(answers['people.list']).filter(row => row && typeof row === 'object' && text(row.name) && isHere(row, place, present)).map(row => ({
    personId: text(row.id) || text(row.name),
    name: text(row.name),
    portrait: text(row.portrait) || null,
    meters: Object.fromEntries(METERS.map(key => [key, Number.isFinite(row.meters?.[key]) ? row.meters[key] : 0])),
  }));
}

/**
 * The indexes of `chat` that get a card: story replies (not the reader's, not system ones); the greeting (before the reader's first message) only with
 * a record, or while it is the newest story message (its card carries the Open Suite corner and the action line).
 */
export function replyIndexes(chat) {
  const all = Array.isArray(chat) ? chat : [];
  const firstUser = all.findIndex(message => message?.is_user);
  const story = (message) => isCarrier(message) && !message.is_system;
  const newest = all.findLastIndex(story);
  const out = [];
  all.forEach((message, index) => {
    if (!story(message)) return;
    if ((firstUser < 0 || index < firstUser) && !readRecord(message) && index !== newest) return;
    out.push(index);
  });
  return out;
}

const CACHE_MAX = 400;

// One reply's state-read part (its rolls, changes, who was here, and the closed card it would show as the newest), from `cache` by its prefix key
// when nothing at or before it changed.
function stateCard(read, cache, key, index, persona) {
  const hit = cache?.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const answers = answersAt(read, index);
  const here = hereOf(answers);
  const rpg = list(answers['party.actors']).length > 0;
  const made = {
    index,
    rolls: rollsOf(answers[ROLLS_QUERY]),
    changes: replyLines(answers) ?? [],
    here,
    closed: newestTopOf(answers, { here, rpg, persona }),
  };
  if (cache) { cache.set(key, made); while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); }
  return made;
}

/**
 * The cards of replies `indexes` (default: every reply of `chat` that gets one) → [{ index, rolls, changes, here, chatter, choices, closed? }] in chat
 * order; only the newest story reply has `closed` (newestTopOf's shape). `read(name, args)` asks the sdk (a gap is null); `persona` is the reader's
 * name and `portrait` their picture on the newest reply's card; `cache` (a Map, kept by the caller) keeps each card's state part by its prefix key and
 * `env` (the switches and settings it was read with). A greeting card is kept only when it has something (rolls, changes, chatter or choices).
 */
export function selectReplyLog(read, { chat = [], indexes = null, persona = '', portrait = null, cache = null, env = '' } = {}) {
  const list0 = Array.isArray(chat) ? chat : [];
  const wanted = new Set(Array.isArray(indexes) ? indexes.filter(Number.isInteger) : replyIndexes(list0));
  const all = replyIndexes(list0);
  const own = all.filter(index => wanted.has(index));
  if (!own.length) return [];
  const chatter = new Map(list(read('chatter.replies', {})).filter(item => Number.isInteger(item?.index)).map(item => [item.index, list(item.lines).filter(row => text(row?.name) && text(row?.text)).map(row => ({ name: text(row.name), text: text(row.text) }))]));
  const choices = new Map(list(read('choices.replies', {})).filter(item => Number.isInteger(item?.index)).map(item => [item.index, list(item.choices).map(text).filter(Boolean)]));
  const firstUser = list0.findIndex(message => message?.is_user);
  const keys = prefixKeys(list0).map(key => `${env}|${persona}|${key}`);
  const out = [];
  for (const index of own) {
    const { closed, ...base } = stateCard(read, cache, keys[index], index, persona);
    const card = { ...base, chatter: chatter.get(index) ?? [], choices: choices.get(index) ?? [] };
    if (index === all.at(-1)) card.closed = { ...closed, you: { ...closed.you, portrait: portrait ?? closed.you.portrait } };
    const greeting = (firstUser < 0 || index < firstUser) && index !== all.at(-1);
    if (greeting && !card.rolls.length && !card.changes.length && !card.chatter.length && !card.choices.length) continue;
    out.push(card);
  }
  return out;
}

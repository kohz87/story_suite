// Building world fingerprints and planner cache keys.

import { sha256 } from '../../../world/hash.js';
import { dayOf, peopleOf } from '../domain.js';

/** A short fingerprint of who is in the world (keys and join minutes): in-flight plans are told apart by it, chat from chat. */
export const fingerprint = (slice, chatId = '') => sha256(JSON.stringify([chatId, peopleOf(slice).map(person => [person.key, person.joined])])).slice(0, 12);

// A batch is told apart by where it starts only: its answer comes after later replies have moved the clock on, and is still the one.
export const batchKey = (print, due) => `batch|${print}|${due.from}`;
export const judgeKey = (print, now) => `judge|${print}|${dayOf(now)}`;

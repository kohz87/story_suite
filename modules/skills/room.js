// The room a skill's description gives a container of the skill's name: "holds 50" and "20 more per rank", any whole number, read as
// `{ holds?, per? }`, and the number they make at a rank. Only these phrases are room; every other number in a description ("3 times a day",
// "holds 3 breaths") is left alone, and a description that says two different numbers for one of them says none. Pure.

import { isRecord } from './shape.js';

/** The most room a skill gives, as the most a carrier may add (inventory CARRY_MAX). */
const ROOM_MAX = 1000;

const NUM = '(\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)';
const THINGS = '(?:(?!(?:a|an|the|to|or|of|in|on|at|for|per|and|with|times)\\b)[\\p{L}-]+\\s+){0,2}(?:items?|things?|objects?|units?|pieces?)';
const RANK = '\\s+(?:per|each|every)\\s+rank\\b(?!-)';
const HOLDS = `(?<!\\b(?:not|cannot|never|longer|can't|don't|doesn't)\\s+)\\bholds?\\s+(?:up\\s+to\\s+)?`;
const FROM = '(?<![\\p{L}\\d.\\-−/])';

// "20 more per rank", wherever it stands.
const MORE = new RegExp(`${FROM}\\+?${NUM}\\s+more${RANK}`, 'giu');
// "20 per rank" and "+20 per rank", only as a phrase of its own ("Stores matter; +20 per rank") or right after "holds" or "holds 50 and".
const PLAIN = new RegExp(`(?:^|[;,.:(]\\s*(?:and\\s+|plus\\s+)?|${HOLDS}(?:\\d[\\d,]*(?:\\s+${THINGS})?(?:\\s*,(?!\\d{3}(?!\\d))\\s*(?:and\\s+|plus\\s+)?|\\s+(?:and|plus)\\s+|\\s*(?=\\+)))?)\\+?\\s*${NUM}${RANK}(?=\\s*(?:$|[;,.:)]))`, 'giu');
// "holds 50", "holds up to 50 small items", at the end of its phrase.
const BASE = new RegExp(`${HOLDS}${NUM}(?:\\s+${THINGS})?(?:\\s+at\\s+(?:first|novice|(?:every|each|any)\\s+rank|all\\s+ranks))?(?=\\s*(?:$|[;:)!]|[.,](?!\\d)|,(?!\\d{3}(?!\\d))\\d+\\s+(?:more\\s+)?(?:per|each|every)\\b|and\\b|plus\\b|\\+))`, 'giu');

const numbersOf = (pattern, text) => [...text.matchAll(pattern)].map(found => Math.min(ROOM_MAX, Number(found[1].replace(/,/g, ''))));

/** What `description` says a container of the skill's name holds: `{ holds?, per? }`, or null when it says no such number. */
export function roomPhrase(description) {
    const text = String(description ?? '');
    const per = new Set([...numbersOf(MORE, text), ...numbersOf(PLAIN, text)]);
    const holds = new Set(numbersOf(BASE, text));
    if (per.size > 1 || holds.size > 1 || !(per.size + holds.size)) return null;
    return { ...(holds.size ? { holds: [...holds][0] } : {}), ...(per.size ? { per: [...per][0] } : {}) };
}

/** Whether `room` is a phrase as a skill's row keeps it. */
export const isRoom = room => isRecord(room) && Object.keys(room).length > 0
    && Object.entries(room).every(([key, value]) => ['holds', 'per'].includes(key) && Number.isSafeInteger(value) && value >= 0 && value <= ROOM_MAX);

/**
 * The phrase `row` keeps once its description is `description` (`row.room`), undefined for none: the last number read when the new words say
 * none. Words that say one are read themselves (roomOf), so what is kept is only used after they are gone.
 */
export const keptRoom = (row, description) => (roomPhrase(description) ? row.room : roomPhrase(row.description) ?? row.room);

/** The room a skill gives at `rank` (0 Novice … 6 Legend), at most ROOM_MAX: by its description, else by the last number read; null for none. */
export function roomOf(row, rank) {
    const phrase = roomPhrase(row?.description) ?? row?.room;
    if (!isRoom(phrase)) return null;
    const { holds, per = 0 } = phrase;
    return Math.min(ROOM_MAX, holds === undefined ? per * (rank + 1) : holds + per * rank);
}

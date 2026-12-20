// The world events worth a request: facts of the world's own steps whose news has reached this place, not told yet. Pure over world.heardHere's answer; the
// same state gives the same list. Rumours stay in the passive news line, and so does anything that says nothing of this place or anyone in it.

import { WORLD_BY } from '../../world/chronicle/world-daily/news-entries.js';
import { wholeWord } from '../../time/tracker/scene.js';
import { plainEvent, proofWords } from './news-words.js';

const DAY = 1440;
const FRESH_DAYS = 14;
const NEAR_DAYS = 3;
const ROAD_DAYS = 30;
const isInt = value => Number.isSafeInteger(value);
const flat = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const dayAt = minutes => Math.floor(minutes / DAY);

// What is known here of an entry: its end's words only once the end has been heard here (the chronicle writes them over the first ones at once).
const knownHere = entry => (entry.news === 'fired' && isInt(entry.endsAt) ? { name: entry.name, summary: '', place: entry.place } : entry);
const namedBy = (text, person) => person.names.some(name => wholeWord(text, name));

/**
 * `heard` (world.heardHere's entries) → the ones worth asking for, best first: [{ id, text, place, teller, today, words }]. `marks`: ready.news (a told or
 * dropped event is never asked again); `now`: the story minute; `people`: those present, [{ name, names, home }]; `dull`: dullWords(). `teller`: the
 * present person it names ('' for none); `today`: it happened here today. Order: here today, naming someone present, the newest, the id.
 */
export function newsToAsk({ heard, marks = {}, now, people = [], dull = new Set() }) {
    if (!isInt(now)) return [];
    const out = [];
    for (const entry of Array.isArray(heard) ? heard : []) {
        if (!WORLD_BY.test(String(entry?.by ?? '')) || entry.tag !== 'fact' || entry.judge === 'pending' || Object.hasOwn(marks ?? {}, entry.id)) continue;
        const at = entry.news === 'ended' ? entry.endsAt : entry.arrivesAt;
        if (!isInt(at) || at > now || now - at > FRESH_DAYS * DAY) continue;
        const known = knownHere(entry);
        const { name, summary } = plainEvent(known);
        const said = summary || name;
        // (what began and ended in one step is told as it happened; an end heard here says it is one)
        const text = entry.news === 'ended' ? `over now: ${said}` : said;
        const place = flat(entry.place);
        const teller = people.find(person => namedBy(`${name}\n${said}`, person)) ?? null;
        const home = place !== '' && people.some(person => flat(person.home) && wholeWord(flat(person.home), place));
        if (!teller && !home && !(typeof entry.days === 'number' && entry.days <= NEAR_DAYS)) continue;
        const words = proofWords(known, dull);
        if (!words.length) continue;
        const today = entry.news === 'fired' && entry.days === 0 && isInt(entry.since) && dayAt(entry.since) === dayAt(now);
        out.push({ id: entry.id, text, place, teller: teller?.name ?? '', today, words, at });
    }
    return out.sort((a, b) => Number(b.today) - Number(a.today) || Number(Boolean(b.teller)) - Number(Boolean(a.teller)) || b.at - a.at || (a.id < b.id ? -1 : 1));
}

/**
 * Whether asking what has been heard here could give anything: an event of the world's own steps in the chronicle's table `events` with no mark in `marks`,
 * whose last word is young enough to still count after the longest way here. (world.heardHere works out every courier's road; this reads the table alone.)
 */
export const newsPossible = (events, marks, now) => isInt(now) && Object.values(events ?? {}).some(event => WORLD_BY.test(String(event?.by ?? ''))
    && !Object.hasOwn(marks ?? {}, event.id) && isInt(event.updated) && now - event.updated <= (FRESH_DAYS + ROAD_DAYS) * DAY);

/** The told and dropped marks whose event the chronicle no longer has (`events`: its table), by id. */
export const goneMarks = (marks, events) => Object.keys(marks ?? {}).filter(id => !Object.hasOwn(events ?? {}, id)).sort();

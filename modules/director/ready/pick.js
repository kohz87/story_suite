// Chooses the one secret or world event to ask for in the next reply, or says why none. Pure: the same rows, people and events give the same answer.
//
// * What: an event that happened here today, else a secret, else other news (events.js gives the events, best first). Never two in one reply.
// * One a person: their first secret not yet told (a pack one, or the one the story made up for them: notebook/read.js secretsOf), once it is live (one of
//   three to five at most, the setting `live`), its gate is open (npc.secrets.open; a made-up one has none), they are here, and this would be at least the seventh reply they are in.
// * Waits: three replies between two tellings, one telling a person a story day. Any telling of a pack secret counts, asked for or not; with no clock only replies count.
//   A small sign counts as a telling here (signs.js: `signs`, the turns they were shown at). Six replies between two tellings of news; a world event missed twice within the last twelve turns is given up (givenUp: its mark is written with the next ask).
//   Two asks in a row passed over start the same wait of three replies.
// * Rest: a secret with three misses or five holds within the last twelve turns is left alone until they are further back. A reply with no change line at all counts as a miss here.
// * Order: one held the last time first, then the one not asked for the longest, then the person's id.

import { BETWEEN, heldOut, passedOver, toldRow } from './told.js';

const NEWS_BETWEEN = 6;
const NEWS_MISSES = 2;
const SEEN_BEFORE = 6;
const WINDOW = 12;
const MISSES = 3;
const UNANSWERED = 2;
const HOLDS = 5;

const recent = (rows, turn) => rows.filter(row => !row.own && row.turn >= turn - WINDOW);

/** The people whose secret may be asked for at `turn`, whatever the waits say: here, live, open, met long enough, not resting. `people`: secretsOf's rows. */
export function readyPeople({ people, rows, turn }) {
    const resting = note => {
        const asks = recent(rows, turn).filter(row => row.note === note);
        return asks.filter(passedOver).length >= MISSES || asks.filter(heldOut).length >= HOLDS;
    };
    return people.filter(person => person.present && person.live !== false && person.ready && person.note && person.seen >= SEEN_BEFORE && !resting(person.note));
}

/** `{ person, note }` (secretsOf's row) or `{ why }`: 'wait' (a telling too near) or 'none'. `day`: the story day or null; `turn`: the next reply's. */
export function pickSecret({ people, rows, turn, day, told }) {
    const out = rows.filter(row => toldRow(row, told));
    if (out.some(row => turn - row.turn <= BETWEEN)) return { why: 'wait' };
    const today = new Set(day === null ? [] : out.filter(row => row.day === day).map(row => row.person));
    const ready = readyPeople({ people, rows, turn });
    if (!ready.length) return { why: 'none' };
    const last = person => rows.findLast(row => row.person === person.person && row.note === person.note && !row.own) ?? null;
    const [first] = ready.filter(person => !today.has(person.person)).map(person => ({ person, last: last(person) }))
        .sort((a, b) => Number(heldOut(b.last)) - Number(heldOut(a.last)) || (a.last?.turn ?? -1) - (b.last?.turn ?? -1) || (a.person.person < b.person.person ? -1 : 1));
    return first ? first.person : { why: 'wait' };
}

/** The world events to give up at `turn`: missed twice within the last twelve turns, with no mark in `marks` (ready.news) yet. */
export const givenUp = ({ rows, marks = {}, turn }) => [...new Set(recent(rows, turn).filter(row => row.event && passedOver(row)).map(row => row.event))]
    .filter(id => !Object.hasOwn(marks, id) && recent(rows, turn).filter(row => row.event === id && passedOver(row)).length >= NEWS_MISSES).sort();

/** pickSecret's answer, or `{ event }` (one of `news()`, newsToAsk's list: asked only when the waits allow a telling of news, for it is the costly question). */
export function pickAsk({ news = () => [], signs = {}, ...secrets }) {
    const { rows, turn, told } = secrets;
    const out = rows.filter(row => toldRow(row, told));
    if (out.some(row => turn - row.turn <= BETWEEN)) return { why: 'wait' };
    // (two asks in a row passed over: the next waits as after a telling, so the story and the world pulse have their turn)
    const asks = rows.filter(row => !row.own).slice(-UNANSWERED);
    if (asks.length === UNANSWERED && asks.every(passedOver) && turn - asks.at(-1).turn <= BETWEEN) return { why: 'wait' };
    if (Object.values(signs).some(shown => turn - shown <= BETWEEN)) return { why: 'wait' };
    const rested = item => recent(rows, turn).filter(row => row.event === item.id && heldOut(row)).length < HOLDS;
    const event = out.some(row => row.event && turn - row.turn <= NEWS_BETWEEN) ? undefined : news().find(rested);
    if (event?.today) return { event };
    const secret = pickSecret(secrets);
    return secret.person || !event ? secret : { event };
}

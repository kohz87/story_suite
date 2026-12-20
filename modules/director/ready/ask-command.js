// `director.ready.ask` (a prelude, sent by the before-reply hook): stores what the reply is asked. It never chooses: the secret or the
// world event is in the payload, with the marks to write, so a Re-read keeps what the reply was really asked, whatever the switches say now.

import { slotValue, toSlot } from '../../../core/slot.js';
import { LIMITS, readReady } from './domain.js';
import { clockNow, foesKept } from './skip.js';

export const ASK = 'director.ready.ask';
const DAY = 1440;
const isInt = value => Number.isSafeInteger(value);
const list = value => (Array.isArray(value) ? value.filter(idOk) : []);
const idOk = value => typeof value === 'string' && value !== '' && value.length <= LIMITS.id;

/** The story day of a story minute, null without one. */
export const dayOf = clock => (isInt(clock) ? Math.floor(clock / DAY) : null);

/** Adds a row to a draft's rows, the oldest going first over the room. Returns its id. */
export function addRow(ctx, draft, row) {
    const id = ctx.id('rd');
    for (const old of readReady(draft).rows.slice(0, Math.max(0, Object.keys(draft.rows).length + 1 - LIMITS.rows))) delete draft.rows[old.id];
    draft.rows[id] = row;
    return id;
}

// The marks of world events: `drop` (given up after its misses) and `gone` (the chronicle has it no more; passed over on replay when the mark is not there).
function markNews(ctx, draft, payload, turn) {
    for (const id of list(payload.drop)) if (!Object.hasOwn(draft.news, id)) draft.news[id] = { s: 'dropped', turn };
    for (const id of list(payload.gone)) if (Object.hasOwn(draft.news, id)) { ctx.ifThere('ready', `/news/${id}`); delete draft.news[id]; }
}

/**
 * `{ at, person, note }` or `{ at, event }` (asked), or `{ at, why }`; `drop`, `gone`: ids of world events to mark given up, and marks to take out.
 * `at`: the reply's place; the receipt marks `chain`, so the notes of this very reply read `now`.
 */
export function askCommand(ctx, payload = {}) {
    if (ctx.cause !== 'system') return ctx.fail('REFUSED', 'The Director asks for a secret or news by itself, before a reply.');
    if (!(isInt(payload.at) && payload.at >= 0)) return ctx.fail('INVALID', `${ASK}: "at" must be the reply's place (a whole number).`);
    const asked = idOk(payload.event) ? { event: payload.event } : idOk(payload.person) && idOk(payload.note) ? { person: payload.person, note: payload.note } : null;
    const read = name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
    const state = { domains: { director: read('director'), dataModules: read('dataModules') } };
    const draft = ctx.draft('ready');
    for (const name of ['rows', 'news', 'signs']) draft[name] ??= {};   // (the first write of a deferred domain; a chat from before the marks)
    const before = slotValue(draft.now);
    const turn = (before?.turn ?? 0) + 1;
    const clock = clockNow(state);
    const row = asked ? addRow(ctx, draft, { ...asked, day: dayOf(clock), turn, out: null }) : null;
    markNews(ctx, draft, payload, turn);
    draft.now = toSlot({ at: payload.at, sid: ctx.reply?.sid ?? null, turn, clock, row, ...(!asked && typeof payload.why === 'string' && payload.why ? { why: payload.why.slice(0, 12) } : {}), ...foesKept(state, before) });
    return { summary: '', narrate: false, data: { chain: true, turn, ...(row ? { asked: row } : {}) } };
}

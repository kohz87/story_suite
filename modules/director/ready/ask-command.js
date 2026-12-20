// `director.ready.ask` (a prelude, sent by the before-reply hook): stores what the reply is asked. It never chooses: the secret is in the payload, so a
// Re-read keeps what the reply was really asked, whatever the switch says now.

import { slotValue, toSlot } from '../../../core/slot.js';
import { LIMITS, readReady } from './domain.js';
import { clockNow, foesKept } from './skip.js';

export const ASK = 'director.ready.ask';
const DAY = 1440;
const isInt = value => Number.isSafeInteger(value);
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

/** `{ at, person, note }` (asked) or `{ at, why }`. `at`: the reply's place; the receipt marks `chain`, so the notes of this very reply read `now`. */
export function askCommand(ctx, payload = {}) {
    if (ctx.cause !== 'system') return ctx.fail('REFUSED', 'The Director asks for a secret by itself, before a reply.');
    if (!(isInt(payload.at) && payload.at >= 0)) return ctx.fail('INVALID', `${ASK}: "at" must be the reply's place (a whole number).`);
    const asked = idOk(payload.person) && idOk(payload.note);
    const read = name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
    const state = { domains: { director: read('director'), dataModules: read('dataModules') } };
    const draft = ctx.draft('ready');
    draft.rows ??= {};   // (the first write of a deferred domain)
    const before = slotValue(draft.now);
    const turn = (before?.turn ?? 0) + 1;
    const clock = clockNow(state);
    const row = asked ? addRow(ctx, draft, { person: payload.person, note: payload.note, day: dayOf(clock), turn, out: null }) : null;
    draft.now = toSlot({ at: payload.at, sid: ctx.reply?.sid ?? null, turn, clock, row, ...(!asked && typeof payload.why === 'string' && payload.why ? { why: payload.why.slice(0, 12) } : {}), ...foesKept(state, before) });
    return { summary: '', narrate: false, data: { chain: true, turn, ...(row ? { asked: row } : {}) } };
}

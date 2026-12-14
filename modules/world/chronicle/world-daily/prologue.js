// World events, the prologue start: which chats are a prologue (they were before the world's start date when their first world step ran), what their daily step is asked
// with, and the replay guard that has a step planned again only when a delete or a Re-read changes whether the start date has been reached (a step whose guard holds stays as stored). Pure.
// Only a chat under the `prologueStart` rule mark asks; one that also began under `prologueNews` has the days before the start date only told (daily/told.js); the start date is the one the clock is seeded from (the chat's frame calendar).

import { makeCalendar } from '../../../time/calendar.js';
import { packCalendarOf, startMinutes } from '../../../time/tracker/time.js';
import { slotValue } from '../../../../core/slot.js';
import { hashJson } from '../../hash.js';
import { ask } from '../queries-parts/shared-ask.js';

const DAY = 1440;
const KIND = 'world.start';

/**
 * The world's start day for the daily step of a prologue chat, else null. A later step keeps what the first stored (`chronicle.daily.prologue`). The first step is
 * one when the clock before the reply, or the clock now, is on an earlier day than the start (so a first reply that jumps past the date still counts).
 */
export function prologueDay(view, minutes) {
    const state = slotValue(view?.state?.domains?.chronicle?.daily);
    if (state) return Number.isInteger(state.prologue) ? state.prologue : null;
    if (view?.rule?.('prologueStart') !== true || typeof view.query !== 'function') return null;
    const query = (name, args) => view.query(name, args);
    const start = packCalendarOf(query)?.start;
    const config = ask(query, 'director.calendar', {});
    if (!start || !config) return null;
    let at = null;
    try { at = startMinutes(makeCalendar(config), start); } catch { at = null; }
    if (at === null) return null;
    const day = Math.floor(at / DAY);
    const before = view.before?.()?.domains?.director?.time?.minutes;
    return [before, minutes].some(clock => Number.isInteger(clock) && Math.floor(clock / DAY) < day) ? day : null;
}

/** Whether a prologue chat's days before the start are only told: kept from its first step (`chronicle.daily.newsOnly`), else the chat's rule mark `prologueNews`. */
export function prologueTold(view) {
    const state = slotValue(view?.state?.domains?.chronicle?.daily);
    return state ? state.newsOnly === true : view?.rule?.('prologueNews') === true;
}

// What a prologue step's start state depends on: whether the world is not stepped yet, waiting or begun before this step, and whether the clock has reached the date.
const inputsOf = (daily, minutes, day) => {
    const state = slotValue(daily);
    return { before: !state ? 'none' : Number.isInteger(state.held) ? 'held' : 'begun', reached: Math.floor(minutes / DAY) >= day };
};

/** The guard the daily step of a prologue chat attaches (`ctx.replayGuard`), on the chronicle and clock before it. */
export function startGuard(ctx, daily, minutes, day) {
    return { owner: 'story-director', version: 2, epoch: ctx.epoch, rulesHash: null, inputHash: ctx.hash(inputsOf(daily, minutes, day)), predicate: { kind: KIND, day, whileHolds: true } };
}

/** `hooks.replayGuard`: off (so the step is planned again) when what the start state depends on is not what it was; undefined for another guard. */
export function startReplayGuard({ state }, { guard }) {
    if (guard?.predicate?.kind !== KIND) return undefined;
    const minutes = state?.domains?.director?.time?.minutes;
    return Number.isInteger(minutes) && hashJson(inputsOf(state?.domains?.chronicle?.daily, minutes, guard.predicate.day)) === guard.inputHash
        ? { ok: true } : { ok: false, reason: 'whether the story has reached the world\'s start date changed' };
}

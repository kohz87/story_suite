// Story Director v2, part **arc**: deciding when the Director plans by itself and why.

import { DEFAULT_LOW_THREADS, DEFAULT_STALL_DAYS, LOW_THREADS_REPLIES } from './thresholds.js';

/** The arc's beats: `{ done, total, active }` (threads tagged with the arc's id). A beat is played when it is not active or the story fired it (`fired`, set by threadsWithArc); `active` holds the beats still to play. */
export function arcBeats(threads, arcId) {
    const beats = arcId ? threads.filter(thread => thread?.kind === 'beat' && thread.arc === arcId) : [];
    const active = beats.filter(thread => thread.status === 'active' && !thread.fired);
    return { done: beats.length - active.length, total: beats.length, active };
}

/** Open threads the world itself still has: active hooks and clocks, and the arc's beats still to play. */
export function openThreads(threads, arcId) {
    const pressing = threads.filter(thread => thread?.status === 'active' && (thread.kind === 'hook' || thread.kind === 'clock') && !thread.offer);
    return pressing.length + arcBeats(threads, arcId).active.length;
}

/**
 * Why the Director should plan by itself now, or null (v1): 'no-arc' (the story tracks something and
 * has no arc), 'arc-end' (every beat of the arc played out), 'stalled' (no beat of the arc coming up
 * within `stallDays` story days) or 'running-low' (fewer than `lowThreads` open threads; 0 turns it
 * off); these two once `repliesSincePlan` reaches LOW_THREADS_REPLIES. A beat without a date, or
 * whose date is more than `stallDays` past, counts as coming up until the arc stands still: none of
 * its beats changed (`moved`, arcMoved) for `stallDays` story days and LOW_THREADS_REPLIES replies
 * (`turn`: the reply count now), so one long skip never ends an arc that plays on.
 * `threads`: each with `kind`, `status`, `fields`, `offer` and `arc` (its arc's id). `arc`: the current
 * arc `{ id, active }` or null; an ended arc counts as none.
 */
export function autoPlanReason({ threads = [], arc = null, now = null, calendar = null, stallDays = DEFAULT_STALL_DAYS, lowThreads = DEFAULT_LOW_THREADS, repliesSincePlan = Infinity, moved = null, turn = null } = {}) {
    if (!arc || arc.active === false) return threads.length ? 'no-arc' : null;
    const { total, active } = arcBeats(threads, arc.id);
    if (total && !active.length) return 'arc-end';
    if (Number.isInteger(now) && active.length && calendar && Number(repliesSincePlan) >= LOW_THREADS_REPLIES) {
        const days = Number.isInteger(stallDays) && stallDays > 0 ? stallDays : DEFAULT_STALL_DAYS;
        const horizon = calendar.addDays(now, days);
        const still = Boolean(moved) && Number.isInteger(turn) && calendar.addDays(moved.time, days) < now && turn - moved.turn >= LOW_THREADS_REPLIES;
        const upcoming = active.some(beat => {
            let date = null;
            try { date = beat.fields?.on ? calendar.parse(beat.fields.on, { reference: now }) : null; } catch { date = null; }
            if (date && date.abs > horizon) return false;
            return Boolean(date && calendar.addDays(date.abs, days) >= now) || !still;
        });
        if (!upcoming) return 'stalled';
    }
    const threshold = Number.isInteger(lowThreads) && lowThreads >= 0 ? lowThreads : DEFAULT_LOW_THREADS;
    if (threshold > 0 && Number(repliesSincePlan) >= LOW_THREADS_REPLIES && openThreads(threads, arc.id) < threshold) return 'running-low';
    return null;
}

/** Why a plan was asked for, in the reader's words. */
export const REASON_TEXT = Object.freeze({
    manual: 'you asked for it',
    'no-arc': 'the story had no arc',
    'arc-end': 'every beat of the last arc played out',
    stalled: 'no beat of the arc was coming up',
    'running-low': 'the story was running low on open threads',
});

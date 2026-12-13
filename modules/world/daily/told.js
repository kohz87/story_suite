// World events, the daily step: the days before the world's start date in a prologue chat that began under the rule mark `prologueNews` (`ws.newsUntil`, that date's
// story day; null in every other chat). The pack's events and templates still come then, and are told, but leave nothing behind. The one exception is an event the pack itself
// dates before the start, or that hangs on the player's own holding: it has happened, so its facts stay (they open lore) and it does not come again. Pure (reads `ws`).

import { anchorString } from './grammar.js';
import { scaleDays } from './durations.js';

/** Whether `day` is one of the days that are only told. */
export const onlyTold = (ws, day) => Number.isInteger(ws.newsUntil) && day < ws.newsUntil;

/** Whether what the event `id` did on `day` counts as having happened (its `fired:`, `ended:` and `lapsed:` anchors, its place in `ws.events` after the start). */
export const counts = (ws, id, day) => !onlyTold(ws, day) || ws.dated.has(id);

/** The part of an effects block that is applied: all of it from the start date on; before it only the facts of an event the pack dates. An event's end goes by the day it fired. */
export function keptEffects(ws, block, source, day) {
    const event = source.kind === 'event';
    if (!onlyTold(ws, event ? ws.events[source.id]?.fired ?? day : day)) return block;
    return event && ws.dated.has(source.id) ? { facts: block?.facts } : null;
}

/** The ids of the events that count in the years before: those that hang on the player's own holding, and those the pack dates before the start: a one-off or chain stage whose `requires` or window names a `date:` before it, and the stages that follow on one of those. */
export function datedEvents(ws, events) {
    const ids = new Set();
    const before = text => {
        const anchor = anchorString(text);
        // The player's own holding (holding-facts.js): what came of it has come.
        if (anchor?.kind === 'fact' && anchor.id.startsWith('pc-')) return true;
        if (anchor?.kind === 'date') {
            const at = ws.cal?.dateDay(anchor.id) ?? null;
            return at !== null && onlyTold(ws, at + (anchor.offset ? scaleDays(anchor.offset, ws.tempo) : 0));
        }
        return Boolean(anchor) && ['stage', 'fired', 'ended'].includes(anchor.kind) && ids.has(anchor.id);
    };
    for (let more = true; more;) {
        const found = events.filter(def => def.kind !== 'recurring' && !ids.has(def.id) && [...(def.requires ?? []), def.window?.after].some(before));
        for (const def of found) ids.add(def.id);
        more = found.length > 0;
    }
    return ids;
}

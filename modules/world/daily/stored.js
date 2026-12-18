// World events, the daily step: what the stored step state keeps of the day's working rows. An event row that says only "dormant" and a
// cooldown that has run out at every tempo tell nothing a missing one does not (events-day.js reads a missing row as dormant, templates-day.js
// a missing cooldown as cooled), so they are left out: the stored slot is written whole on every stepped day. Pure.

import { scaleDays } from './durations.js';

const SLOWEST = 4;   // the highest tempo a step takes (step.js: 0.25-4), which scales a cooldown the longest

const bareDormant = row => row !== null && typeof row === 'object' && row.state === 'dormant' && Object.keys(row).length === 1;

/** `events` without the rows that say only `{ state: 'dormant' }` (the same object when there is none). */
export function storedEvents(events) {
    const rows = Object.entries(events ?? {});
    return rows.some(([, row]) => bareDormant(row)) ? Object.fromEntries(rows.filter(([, row]) => !bareDormant(row))) : events;
}

/**
 * `cooldowns` without the ones no later day reads: a template's last day `day` or more days back than its cooldown at the slowest tempo, or a
 * template with no cooldown. A key whose template is not in `templates` (a pack that changed) is kept.
 */
export function storedCooldowns(cooldowns, templates, day) {
    // (two packs may name one template alike, and they share its key: the longest cooldown of them holds; 0 when none has one)
    const longest = new Map();
    for (const def of templates ?? []) longest.set(def.id, Math.max(longest.get(def.id) ?? 0, def.cooldown?.days ?? 0));
    const keep = ([key, last]) => {
        const at = key.indexOf('@');
        const days = longest.get(at < 0 ? key : key.slice(0, at));
        if (days === undefined) return true;
        if (!days || !Number.isInteger(last)) return false;
        return !Number.isInteger(day) || day - last < scaleDays(days, SLOWEST);
    };
    const rows = Object.entries(cooldowns ?? {});
    return rows.every(keep) ? cooldowns : Object.fromEntries(rows.filter(keep));
}

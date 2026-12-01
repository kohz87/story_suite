// A stretch and a clock time written as one: "+453d 6:15 am", "+10d, 7 pm", "+2d at dusk".

import { durationMinutes } from './duration.js';

// What may stand between the stretch and the clock time.
const LEAD = /^[\s,;–—-]*(?:(?:and|then)\s+)?(?:(?:at|by|around|about|in\s+the)\s+)?/i;
const TAIL = /[\s.!]+$/;

/**
 * `[stretch, clock time]` when `words` are a stretch of time followed by nothing but a bare clock time or part of the day as `calendar` reads it,
 * else null (a whole stretch, a date, or any other words). The longest stretch at the start is the stretch.
 */
export function stretchAndClock(words, calendar) {
    if (durationMinutes(words) !== null) return null;
    const cuts = [...words.matchAll(/[\s,;]+/g)].map(match => match.index).reverse();
    const cut = cuts.find(at => durationMinutes(words.slice(0, at)) !== null);
    if (cut === undefined) return null;
    const clock = words.slice(cut).replace(LEAD, '').replace(TAIL, '');
    // The reader takes a time from among other words, so what it read must be all there is.
    const read = clock && calendar.parse(clock, { reference: null }) === null ? calendar.parse(clock, { reference: 0 }) : null;
    if (!read?.hasTime || read.text.replace(TAIL, '').toLowerCase() !== clock.toLowerCase()) return null;
    return [words.slice(0, cut).replace(/[\s,;]+$/, ''), clock];
}

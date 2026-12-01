// A stretch and a clock time written as one time line ("! time +453d 6:15 am"), read as the two lines the rules teach.

import { parseChanges } from '../../../../core/capture.js';
import { durationMinutes } from './duration.js';
import { splitTimeLine } from './timeline.js';

// What may stand between the stretch and the clock time.
const LEAD = /^[\s,;–—-]*(?:(?:and|then)\s+)?(?:(?:at|by|around|about|in\s+the)\s+)?/i;
const TAIL = /[\s.!]+$/;

// `[stretch, clock time]` when `words` are a stretch of time followed by nothing but a bare clock time or part of the day as `calendar` reads it,
// else null (a whole stretch, a date, or any other words). The longest stretch at the start is the stretch.
function stretchAndClock(words, calendar) {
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

/**
 * For "! time +453d 6:15 am", the two parsed lines "! time +453d" and "~ time 6:15 am", as if the narrator had written them; null for any
 * other line, the joined date form ("~ time <date> · ! time +2h", timeline.js) included.
 */
export function splitStretchClock(line, calendar) {
    if (line?.op !== '!' || line.kind !== 'time' || splitTimeLine(line).length > 1) return null;
    const words = [line.name, line.text].map(part => String(part ?? '').trim()).filter(Boolean).join(' ');
    const both = stretchAndClock(words.replace(/^<\s*([\s\S]*?)\s*>$/, '$1').trim(), calendar);
    return both ? parseChanges(`! time ${both[0]}\n~ time ${both[1]}`).lines : null;
}

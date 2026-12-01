// Story Director v2, tracker part: the line each time receipt of one reply shows in the reply's Changes. It is worked out when it is
// asked for, by walking the reply's clock receipts from the clock before the reply as replayed, so after a delete of an earlier reply the
// days, the dates and whether a clock face was used are those of the story as it stands now. Pure.

import { stepClock } from '../../world/chronicle/days-parts/clock-step.js';
import { movedNote } from './moved-days.js';
import { DAY_MINUTES } from './time-parts/limits.js';

// A refusal that quotes the story time of the day the line was read (clock-face.js), and the clamp sentence (timeline.js held()).
const GOES_BACK = /(".*?") (?:is earlier than|names a date before) the story time \([^)]*\); the clock never goes back(?:, so the line was not used\.|\. If a new day has begun, write ".*?"\.)/g;
const CUT = /".*?" (?:moves|would take) the story time .*?(?:"Longest time jump"\)\.|$)/;

// The stored reason as it holds on a clock that reads `now` before the line (`read`: what it read when the line was read). `anchored`: a
// refused clock face that replay reads again, so it is still refused, against `now`.
function reasonNow(calendar, data, { now, read, anchored }) {
    const reason = data.notUsed?.reason ?? '';
    if (!reason || now === read) return reason;
    if (anchored) return reason.replace(/the story time \([^)]*\)/, () => `the story time (${calendar.format(now)})`);
    const back = reason.replace(GOES_BACK, '$1 was before the story time when this reply was read, so it was not used. Re-read the reply to read it again.');
    // A date cut at the longest jump was stored as that minute: it stays there, however far that now is.
    return data.kind === 'set' ? back.replace(CUT, () => `This line was cut at the longest time jump when the reply was read; the story time stops at ${calendar.format(data.minutes)}.`) : back;
}

// { line, detail?, refused? } for one time receipt that took the clock from `now` to `after`, or null when it has nothing to say.
function cardFor(calendar, data, { now, after, dated }) {
    const read = Number.isSafeInteger(data.from) ? data.from : data.minutes;
    let refused = data.lineRefused === true;
    let reason = data.notUsed?.reason ?? '';
    if (Number.isSafeInteger(now)) {
        const anchored = refused && data.kind === 'same' && Number.isSafeInteger(data.to);
        // The face on the day the clock now stands on (ops/anchored.js): not earlier than the clock, so replay uses the line.
        const used = anchored && data.to + DAY_MINUTES * (Math.floor(now / DAY_MINUTES) - Math.floor(read / DAY_MINUTES)) >= now;
        if (used) [refused, reason] = [false, ''];
        else reason = reasonNow(calendar, data, { now, read, anchored });
    }
    const moved = dated ? movedNote(calendar, now, after) : null;
    if (moved) return { line: moved.text, ...(reason ? { detail: reason } : {}) };
    if (!reason) return null;
    return { line: data.notUsed.line, detail: reason, ...(refused ? { refused: true } : {}) };
}

/**
 * The Changes lines of one reply's receipts: for each of `receipts` (all of the reply's, in order, the reader's own edits too, as they
 * all move the clock) `{ line, detail?, refused? }` for a time line with something to say, else null. `clock`: `{ minutes, fromDefault }`,
 * the clock as replayed before the reply. No days are told from or to a date that is not known (the calendar's default start).
 */
export function timeCards({ calendar, clock = {}, receipts = [] }) {
    let now = Number.isSafeInteger(clock.minutes) ? clock.minutes : null;
    let dated = now !== null && clock.fromDefault !== true;
    return receipts.map(receipt => {
        const data = receipt?.data;
        const after = data ? stepClock(now, receipt) : now;
        const line = receipt?.type === 'capture.time' && data;
        // The date is known after the reader's own set, and after the story's first date.
        const known = receipt?.type === 'director.clock' || (line && data.kind === 'set' && data.undated !== true && data.lineRefused !== true) || dated;
        const card = line ? cardFor(calendar, data, { now, after, dated: dated && data.undated !== true }) : null;
        [now, dated] = [after, Boolean(known)];
        return card;
    });
}

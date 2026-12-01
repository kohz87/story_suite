// The `time` kind's `split` (registry captureEntry): which written time line the story's capture runs as two.

import { calendarOf, packCalendarOf, settingsFrom, splitStretchClock } from '../time.js';

/** A reply marked `timeJoin` runs "! time +453d 6:15 am" as its two lines, on the chat's calendar; null: the line runs as written. */
export function splitTimeCapture(line, { rules, query, settings }) {
    if (!rules.includes('timeJoin')) return null;
    return splitStretchClock(line, calendarOf(settingsFrom(settings), packCalendarOf(query)));
}

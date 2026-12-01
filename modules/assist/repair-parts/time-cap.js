// A repaired time stretch capped: more than a day needs the reply to say a day or more passed. Pure.

import { parseChanges } from '../../../core/capture.js';
import { PRESETS, makeCalendar } from '../../time/calendar.js';
import { durationMinutes, splitStretchClock, splitTimeLine } from '../../time/tracker/time.js';

export const MAX_STRETCH_MINUTES = 24 * 60;
const UNIT = { m: 1, h: 60, d: 1440 };
// Only to tell a clock time from other words, in a stretch with a clock time ("+10d 7 pm").
const CALENDAR = makeCalendar(PRESETS.gregorian);
// What a reply says when more than a day went by: "the next morning", "by the next evening", "two days later", "after three days of hard riding", "for a week",
// "after a fortnight", "on the third day", "overnight", "slept". An ordinal below the third ("the second day") or a distance ("two full days of road still lay ahead") says nothing passed.
const COUNT = '(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|few|many|\\d+)(?:\\s+(?:full|whole|long|hard|more|solid|good))?';
const SAID = new RegExp([
    '\\b(?:next|following) (?:day|morning|dawn|afternoon|evening|night|week)\\b', '\\bovernight\\b', '\\btomorrow\\b', '\\bthe (?:day|night) after\\b', '\\bslept\\b',
    '\\b(?:days?|nights?|weeks?|fortnights?|months?) (?:later|passed|went by|slipped by)\\b', '\\b(?:for|after|in) (?:days|weeks|months)\\b',
    '\\b(?:an?|one) (?:week|fortnight|month)\\b', '\\bfortnight\\b', '\\b(?:third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) (?:day|night)\\b',
    `\\b${COUNT}\\s+(?:days?|nights?|weeks?|fortnights?|months?)\\b`,
].join('|'), 'ig');
const DISTANCE = /\b(?:still|yet) (?:lay|lie|lies|ahead|to go)\b|\blay (?:between|ahead)\b|\bahead of\b|\bremain(?:ed|s)?\b|\bto go\b|\baway\b|\bfrom (?:here|now)\b|\bbetween you\b/i;
const ONE = /^(?:an?|one) (?:day|night)\b/i;

/** True when `story` names a stretch longer than a day that went by (a duration, not a distance still to cover). */
export function statesLongStretch(story) {
    const text = String(story ?? '');
    for (const match of text.matchAll(SAID)) {
        if (ONE.test(match[0])) continue;
        const tail = text.slice(match.index + match[0].length).split(/[.!?\n]/)[0];
        if (DISTANCE.test(tail)) continue;
        return true;
    }
    return false;
}

// A repaired `! time +N<m|h|d>` line, or a stretch with a clock time ("+10d 7 pm", or joined by "·"): { minutes, cut: the line cut to a day,
// the clock time kept }; null for any other line.
function stretch(raw) {
    const line = parseChanges(`<Changes>\n${raw}\n</Changes>`).lines[0];
    if (line?.op !== '!' || line.kind !== 'time') return null;
    const cut = `! time +${MAX_STRETCH_MINUTES / 60}h`;
    const together = splitStretchClock(line, CALENDAR);
    if (together) return { minutes: durationMinutes(together[0].name), cut: `${cut} ${together[1].name}` };
    const [first, second] = splitTimeLine(line);
    if (second?.op === '~') return { minutes: durationMinutes(first.name), cut: `${cut} · ~ time ${second.name}` };
    const match = /^\+(\d{1,6})\s*([mhd])$/i.exec(String(line.name).trim());
    return match ? { minutes: Number(match[1]) * UNIT[match[2].toLowerCase()], cut } : null;
}

/**
 * `lines` (the repair's raw change lines) with each `! time` stretch over a day cut to `+24h` unless `story` names a stretch longer than a day;
 * { lines, cut: [{ line, why }] } where `cut` holds what was cut, for a Problems note on the reply.
 */
export function capStretch(lines, story) {
    const said = statesLongStretch(story);
    const cut = [];
    const kept = lines.map(raw => {
        const found = stretch(raw);
        if (said || !(found?.minutes > MAX_STRETCH_MINUTES)) return raw;
        cut.push({ line: raw, why: 'the reply does not say a day or more passed, so the time was cut to ! time +24h' });
        return found.cut;
    });
    return { lines: kept, cut };
}

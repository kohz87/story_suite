// Story Director v2, tracker part: the receipt data a time line adds when the line was not used, or was read in part. The reason
// is the plain sentence the time reader already gives for the Problems list, or the words of a read line that the calendar passed
// over (unreadReason). The reply's Changes line is worked out from the receipt when it is asked for (time-card.js).

import { notUsedData } from '../../../core/notused/record.js';
import { stripMarkdown } from '../calendar-parts/parse.js';

// Words that change nothing about the time read; a "!" line that landed on a later day also reads the words that say so.
const FILLER = new Set(['a', 'an', 'and', 'then', 'at', 'by', 'on', 'of', 'in', 'the', 'around', 'about', 'approx', 'approximately', 'roughly', 'just', 'later', 'this', 'that', 'same', 'day', 'today', 'tonight', 'now', 'still']);
const NEXT_DAY_WORDS = ['next', 'tomorrow', 'following', 'after'];
// (No colon: a clock time the reader wrote, "9:00", is quoted whole.)
const SPLIT = /[\s,;.!?()[\]{}"'“”‘’–—|·/\\-]+/u;

/**
 * Why part of a time line that was read still changed nothing: the words of `words` outside what `calendar.parse` read (`parsed.text`),
 * less filler, as one sentence ("\"+3 eons\" was not read; …"), or '' when nothing was passed over. Parts of the day are left out only when
 * what was read holds a time of day. Weekday names are left out when it holds a date; without one, only the name of the day the line landed
 * on (`landed`, a story minute) is. `nextDay`: a "!" line that landed on a later day, so the words for that ("next", "following",
 * "after", "tomorrow") were read too ("after tomorrow" means a day further on, so it is not).
 */
export function unreadReason(calendar, words, parsed, { nextDay = false, landed = null } = {}) {
    if (!parsed?.text) return '';
    const rest = stripMarkdown(words).replace(parsed.text, ' ');
    const dated = calendar.parse(parsed.text, { reference: null }) !== null;
    const named = dated ? calendar.config.week ?? [] : [Number.isSafeInteger(landed) ? calendar.weekday(landed) : ''].filter(Boolean);
    const days = named.map(name => name.toLowerCase());
    const known = new Set([
        ...FILLER, ...days, ...days.map(name => name.slice(0, 3)),
        ...(nextDay && !/after\s+tomorrow/i.test(words) ? NEXT_DAY_WORDS : []),
        ...(parsed.hasTime ? Object.keys(calendar.config.partsOfDay ?? {}) : []),
    ]);
    const left = rest.split(SPLIT).map(token => token.replace(/^:+|:+$/g, '')).filter(token => token && token !== '+' && !known.has(token.toLowerCase())).join(' ');
    if (!left) return '';
    return `"${left.slice(0, 80)}" was not read; the time was read from "${parsed.text.trim()}" alone.`;
}

/**
 * The receipt `data` a time line adds: `notUsed: { line, reason }` when `reason` is set (the line was not used, was cut or was read
 * in part), with `lineRefused: true` when none of the line was used. `{}` when there is nothing to say.
 */
export function timeNotUsedData({ line, reason = '', refused = false }) {
    if (!reason) return {};
    return { ...notUsedData(line, reason), ...(refused ? { lineRefused: true } : {}) };
}

// Story Director v2, tracker part: the receipt data a time line adds when the line was not used, or was read in part, and the
// moved-days entry when it moved the date. The reason is the plain sentence the time reader already gives for the Problems list,
// or the words of a read line that the calendar passed over (unreadReason).

import { notUsedData } from '../../../core/notused/record.js';
import { stripMarkdown } from '../calendar-parts/parse.js';
import { movedNote } from './moved-days.js';

// Words that change nothing about the time read; a skip ("! time next day at 8 am") also reads the words that make it one.
const FILLER = new Set(['a', 'an', 'and', 'then', 'at', 'by', 'on', 'of', 'in', 'the', 'around', 'about', 'approx', 'approximately', 'roughly', 'just', 'later', 'this', 'that', 'same', 'day', 'today', 'tonight', 'now', 'still']);
const SKIP_WORDS = ['next', 'tomorrow'];
const SPLIT = /[\s,;.!?()[\]{}:"'“”‘’–—|·/\\-]+/u;

/**
 * Why part of a time line that was read still changed nothing: the words of `words` outside what `calendar.parse` read (`parsed.text`),
 * less filler, weekday names and parts of the day, as one sentence ("\"+3 eons\" was not read; …"), or '' when nothing was passed over.
 * `skip`: the line was read as a skip to another day, so "next" and "tomorrow" were read too.
 */
export function unreadReason(calendar, words, parsed, skip = false) {
    if (!parsed?.text) return '';
    const rest = stripMarkdown(words).replace(parsed.text, ' ');
    const days = (calendar.config.week ?? []).map(name => name.toLowerCase());
    const known = new Set([...FILLER, ...(skip ? SKIP_WORDS : []), ...days, ...days.map(name => name.slice(0, 3)), ...Object.keys(calendar.config.partsOfDay ?? {})]);
    const left = rest.split(SPLIT).filter(token => token && token !== '+' && !known.has(token.toLowerCase())).join(' ');
    if (!left) return '';
    return `"${left.slice(0, 80)}" was not read; the time was read from "${parsed.text.trim()}" alone.`;
}

/**
 * The receipt `data` a time line adds: `notUsed: { line, reason }` when `reason` is set (the line was not used, was cut or was read
 * in part), `moved: { days, text }` when `from` → `to` crosses a day boundary, and `card` (the line the reply's Changes list shows,
 * `reply.changes`): the moved entry with the reason beside it, else the line and its reason, marked `refused` when none of the line
 * was used. `{}` when there is nothing to say.
 */
export function timeNotUsedData({ calendar, line, reason = '', from, to, refused = false }) {
    const notes = reason ? notUsedData(line, reason) : {};
    const moved = movedNote(calendar, from, to);
    let card = null;
    if (moved) card = { line: moved.text, ...(reason ? { detail: notes.notUsed.reason } : {}) };
    else if (reason) card = { line: notes.notUsed.line, detail: notes.notUsed.reason, ...(refused ? { refused: true } : {}) };
    return { ...notes, ...(moved ? { moved } : {}), ...(card ? { card } : {}) };
}

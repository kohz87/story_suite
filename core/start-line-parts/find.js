// The job: what counts as a greeting's start line (`~ start …`) and where each one stands in a text: the hidden comment form, and a bare line typed by hand. Pure.

import { closedPairs } from '../capture/blocks-parts/pairs.js';

const START = /^\s*~\s*start(?![\p{L}\p{N}_-])/iu;
// A bare line (no comment) counts only when what follows `~ start` opens as a start does: at most one era word, then a date (`599-10-01`, `599-Goldwane-12`
// or `Goldwane 12, 599`, as parse.js reads them). Headers like "~ Start of Chapter 1 ~" are story text. What stands after the date is parse.js's to judge.
const DATED = /^\s*~\s*start\s+(?:[^\s|]+\s+)?(?:\d{1,6}-(?:\d{1,3}|\p{L}[^|\d-]*?)-\d{1,3}|\p{L}[^\s|,]*\s+\d{1,3}\s*,\s*\d{1,6})(?=\s|\||$)/iu;
const OPEN = /<!--/g;
const CLOSE = /-->/g;

/** Whether `text` begins as a start line does: `~ start` in any letter case, leading whitespace allowed. */
export const isStartText = text => START.test(String(text ?? ''));

// Every comment's characters as \u0001, line breaks kept: a bare line is looked for only outside comments.
function maskComments(text, pairs) {
    let out = '';
    let at = 0;
    for (const pair of pairs) {
        out += text.slice(at, pair.start) + text.slice(pair.start, pair.end).replace(/[^\r\n]/g, '\u0001');
        at = pair.end;
    }
    return out + text.slice(at);
}

const lineStartOf = (text, at) => text.lastIndexOf('\n', at - 1) + 1;
const lineEndOf = (text, at) => { const end = text.indexOf('\n', at); return end < 0 ? text.length : end; };
const blankBetween = (text, from, to) => !text.slice(from, to).trim();

/**
 * Every start line in `text`, in order: `[{ form: 'comment' | 'bare' | 'open', start, end, body, alone }]`. `body` is the line from its `~` on, trimmed; `start` and
 * `end` bound what writes it (the whole comment, or the bare line without its line break); `alone`: nothing else stands on its line or lines. A comment counts
 * when its text begins with `~ start`; a bare line also needs a date there (DATED). Other comments, and lines inside them, are never one. `open`: such a comment that is never closed (it runs to its line's end here).
 */
export function findStartLines(text) {
    const value = String(text ?? '');
    const pairs = closedPairs(value, OPEN, CLOSE).map(pair => ({ ...pair }));
    const found = [];
    for (const pair of pairs) {
        const body = value.slice(pair.bodyStart, pair.bodyEnd);
        if (!isStartText(body)) continue;
        const alone = blankBetween(value, lineStartOf(value, pair.start), pair.start) && blankBetween(value, pair.end, lineEndOf(value, pair.end));
        found.push({ form: 'comment', start: pair.start, end: pair.end, body: body.trim(), alone });
    }
    const masked = maskComments(value, pairs);
    let at = 0;
    for (const line of masked.split('\n')) {
        const start = at;
        at += line.length + 1;
        const unclosed = /^\s*<!--/.test(line);
        if (!(unclosed ? isStartText(line.replace(/^\s*<!--/, '')) : DATED.test(line.split('\u0001')[0]))) continue;
        // (a comment later on the same line is not part of the bare line)
        const cut = line.indexOf('\u0001');
        const length = (cut < 0 ? line : line.slice(0, cut)).trimEnd().length;
        const body = value.slice(start, start + length).replace(/^\s*<!--/, '').trim();
        found.push({ form: unclosed ? 'open' : 'bare', start, end: start + length, body, alone: cut < 0 });
    }
    return found.sort((a, b) => a.start - b.start);
}

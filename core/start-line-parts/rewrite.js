// The job: putting a start line into a greeting's text: every start line it holds is taken out and the new one stands on its own line at the top. Pure.

import { findStartLines } from './find.js';

// Where a hit's removal ends: its whole line and the line break when nothing else stands on it.
function cut(text, hit) {
    if (!hit.alone) return [hit.start, hit.end];
    const from = text.lastIndexOf('\n', hit.start - 1) + 1;
    const next = text.indexOf('\n', hit.end);
    return [from, next < 0 ? text.length : next + 1];
}

/** `text` (message 0) with `comment` (composeStartLine's) as its one start line; `comment` '' only takes the lines out. */
export function withStartLine(text, comment) {
    let rest = String(text ?? '');
    for (const hit of findStartLines(rest).reverse()) {
        const [from, to] = cut(rest, hit);
        rest = rest.slice(0, from) + rest.slice(to);
    }
    if (!comment) return rest;
    return rest ? `${comment}\n${rest}` : comment;
}

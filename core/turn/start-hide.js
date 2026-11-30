// Story Suite v2: keeping a greeting's start line out of an outgoing prompt, in chat completion and text completion. The comment form goes wherever it
// stands, matched within one line only (a text-completion prompt joins every message, so a comment must not pair across them). Two forms are known by their
// text in message 0, and go wherever that exact text stands, with a line break that follows it: a bare line typed by hand, and a comment the chat reads
// whose "<!--" or "-->" is on another line than its words.

import { findStartLines, stripStartLine } from '../capture.js';

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const removed = (text, words, gap) => text.replace(new RegExp(`${escaped(words)}${gap}(?:\\r?\\n)?`, 'g'), '');

/** `text` (one message's content, or a whole text-completion prompt) without start lines. `chat`: SillyTavern's chat array. */
export function hideStartLines(text, chat) {
    const first = chat?.[0];
    const own = first && !first.is_user ? findStartLines(first.mes) : [];
    let out = text;
    // (Before the strip by line, which would cut into such a comment's text.)
    for (const line of own) {
        const span = first.mes.slice(line.start, line.end);
        if (line.form === 'comment' && span.includes('\n') && !line.body.includes('\n')) out = removed(out, span, '[ \\t]*');
    }
    out = stripStartLine(out, { byLine: true });
    for (const line of own) if (line.form === 'bare') out = removed(out, line.body, '[ \\t]*');
    return out;
}

// Story Suite v2: keeping a greeting's start line out of an outgoing prompt, in chat completion and text completion. The comment form goes wherever it
// stands, matched within one line only (a text-completion prompt joins every message, so a comment must not pair across them); a bare line typed by hand
// is known only by its words in message 0, and goes wherever those words stand, with a line break that follows them.

import { findStartLines, stripStartLine } from '../capture.js';

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `text` (one message's content, or a whole text-completion prompt) without start lines. `chat`: SillyTavern's chat array. */
export function hideStartLines(text, chat) {
    let out = stripStartLine(text, { byLine: true });
    const first = chat?.[0];
    if (!first || first.is_user) return out;
    for (const line of findStartLines(first.mes)) {
        if (line.form !== 'bare') continue;
        out = out.replace(new RegExp(`${escaped(line.body)}[ \\t]*(?:\\r?\\n)?`, 'g'), '');
    }
    return out;
}

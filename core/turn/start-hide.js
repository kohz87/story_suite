// Story Suite v2: keeping a greeting's start line out of an outgoing prompt, in chat completion and text completion. The comment form goes wherever it
// stands; a bare line typed by hand is known only by its words in message 0, and goes where those words end a line of the prompt.

import { findStartLines, stripStartLine } from '../capture.js';

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `text` (one message's content, or a whole text-completion prompt) without start lines. `chat`: SillyTavern's chat array. */
export function hideStartLines(text, chat) {
    let out = stripStartLine(text);
    const first = chat?.[0];
    if (!first || first.is_user) return out;
    for (const line of findStartLines(first.mes)) {
        if (line.form !== 'bare') continue;
        out = out.replace(new RegExp(`${escaped(line.body)}[ \\t]*(?:\\r?\\n|$)`, 'g'), '');
    }
    return out;
}

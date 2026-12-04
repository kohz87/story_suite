// Story Suite v2: a start line typed by hand (bare) is written into the hidden comment form, in the shown greeting and every greeting swipe, while the
// chat holds only the greeting. A chat the reader has written in is never rewritten.

import { findStartLines } from '../capture.js';

// `text` with every bare start line that stands alone written as a comment.
function commented(text) {
    if (typeof text !== 'string') return text;
    let out = text;
    for (const line of findStartLines(text).reverse()) {
        if (line.form !== 'bare' || !line.alone || /<!--|-->/.test(line.body)) continue;
        out = `${out.slice(0, line.start)}<!-- ${line.body} -->${out.slice(line.end)}`;
    }
    return out;
}

/** Rewrites the lone greeting of `chat` in place. → true when its text or a swipe changed (the caller redraws and saves). */
export function rewriteGreeting(chat) {
    if (!Array.isArray(chat) || chat.length !== 1) return false;
    const greeting = chat[0];
    if (!greeting || greeting.is_user || greeting.is_system) return false;
    const swipes = Array.isArray(greeting.swipes) ? greeting.swipes : null;
    // (a new swipe being written still shows another's text: left alone)
    if (swipes && Number.isInteger(greeting.swipe_id) && swipes[greeting.swipe_id] !== greeting.mes) return false;
    let changed = false;
    const mes = commented(greeting.mes);
    if (mes !== greeting.mes) { greeting.mes = mes; changed = true; }
    for (let at = 0; swipes && at < swipes.length; at += 1) {
        const next = commented(swipes[at]);
        if (next !== swipes[at]) { swipes[at] = next; changed = true; }
    }
    return changed;
}

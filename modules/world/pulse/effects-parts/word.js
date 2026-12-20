// What may stand in the pulse's place: a word of the people you know, when one is due (never on a skipped reply, and never two within four replies, except that
// news of someone waits only two after a sign: the moment someone is back is short). The choice is made from the state alone, never from the roll's draws,
// so a swipe shows the same one. Also whether the Director asks this reply for something.

import { slotValue } from '../../../../core/slot.js';
import { personNews } from '../../../director/lives/word.js';
import { smallSign } from '../../../director/ready/signs.js';
import { BRIEF_CHARS } from './lines.js';

/** The kinds a word is kept under in the pulse's results, with the words the pulse's history and the receipts show for them. */
export const WORD_KINDS = Object.freeze({ PERSON_NEWS: 'News of someone you know', SMALL_SIGN: 'A small sign' });
const APART = 4;
const AFTER_SIGN = 2;

// Who may have a word, in their order (news of someone first; signs last): `(tools) => { kind, line, mark() } | null`. `mark` writes that it was told.
const SOURCES = Object.freeze([tools => personNews({ ...tools, kind: 'PERSON_NEWS', max: BRIEF_CHARS }), tools => smallSign({ ...tools, kind: 'SMALL_SIGN' })]);

export const isWord = entry => Object.hasOwn(WORD_KINDS, entry?.kind);

/** Whether the Director asks the reply `{ at, sid }` for a secret or for news: the slot this very reply's ask wrote (`sid` null in the preview before it). */
export function askedFor(ready, { at, sid }) {
    const now = slotValue(ready?.now);
    return now !== null && now.at === at && (now.sid ?? null) === sid && typeof now.row === 'string';
}

/** The word for this reply, marked as told: `{ kind, text: '', told: the line's text }`, or null. `before`: the pulse's earlier results; `tools`: what the sources read. */
export function wordEntry(before, tools, sources = SOURCES) {
    const near = before.slice(-APART).findLast(isWord);
    if (near && (near.kind !== 'SMALL_SIGN' || before.slice(-AFTER_SIGN).some(isWord))) return null;
    // (after news of someone, a sign is looked for first, so the news never crowds the signs out)
    const order = before.findLast(isWord)?.kind === 'PERSON_NEWS' ? [...sources].reverse() : sources;
    for (const source of near ? order.slice(0, 1) : order) {
        const word = source(tools);
        if (!word) continue;
        word.mark();
        return { kind: word.kind, text: '', told: word.line };   // (its words are told in the receipt alone)
    }
    return null;
}

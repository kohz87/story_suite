// Story Suite v2: the story date a reply's hidden comment carries in its header (`date:CY-600-December-4`), for readers of the chat text.

import { replacePairs } from './pairs.js';
import { hiddenPairs } from './marker.js';

// Header words are split on spaces, so the date is one word: its spaces become dashes and its commas go.
// Only written, never read back as state: a tool that summarises the chat (a memory book) sees which story
// day a reply is on, which the reply's own lines only say on a skip (`! time`).
const dateWord = date => {
    // No `--` or `>` (a calendar's month name is the pack's): the word stays inside the HTML comment.
    const text = String(date ?? '').replace(/[,<>]/g, ' ').trim().split(/\s+/).filter(Boolean).join('-').replace(/-{2,}/g, '-');
    return text ? `date:${text}` : '';
};

/**
 * `mes` with the header of each hidden comment from `from` on carrying story date `date` ("CY 600, December 4"), or no
 * date word when `date` is empty. Other header words (off:, cap:) stay as they are.
 */
export function markDate(mes, date, from = 0) {
    const text = String(mes ?? '');
    const word = dateWord(date);
    const pairs = hiddenPairs(text).filter(pair => pair.start >= from);
    if (!pairs.length) return text;
    return replacePairs(text, pairs, pair => {
        const body = text.slice(pair.bodyStart, pair.bodyEnd);
        const nl = body.indexOf('\n');
        const words = (nl < 0 ? body : body.slice(0, nl)).trim().split(/\s+/).filter(item => item && !item.startsWith('date:'));
        if (word) words.push(word);
        return `${text.slice(pair.start, pair.bodyStart)}${words.map(item => ` ${item}`).join('')}${nl < 0 ? '' : body.slice(nl)}${text.slice(pair.bodyEnd, pair.end)}`;
    });
}

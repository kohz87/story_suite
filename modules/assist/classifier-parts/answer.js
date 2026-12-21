// Reading the classifier's answer: the check lines (at most 5, 3 of them the reader's), none, or a plain-sentence error.

import { extractBlock, parseChanges } from '../../../core/capture.js';
import { clip } from '../common.js';
import { CHECK_KIND } from './names.js';
import { checkLine, leaveOrdinary, normalizeDc } from './check-line.js';

// `none`, `None.`, `none (just talk)`: the first word decides.
const NONE = /^\W*(?:none|no check)\b/i;
const MAX_LINES = 5;
const MAX_READER = 3;
const keyOf = value => String(value ?? '').normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();

// Whether `who` is the reader: nobody, "you", or the reader's whole or first name when no companion here is called that.
function isReader(who, readerNames, companions) {
    const name = keyOf(who);
    if (!name || name === 'you' || name === 'reader') return true;
    if (companions.some(other => keyOf(other) === name)) return false;
    return readerNames.some(own => keyOf(own) === name || keyOf(own).split(' ')[0] === name);
}

// A reader's line is kept with no `who`, so the stored payload alone says whose it is.
function asReader(line) {
    if (!line.labels.who) return line;
    const { who, ...labels } = line.labels;
    return checkLine({ ...line, labels });
}

/**
 * The classifier's answer read with Story Block's change-line parser: { lines } (the usable check lines in order: a line that is not
 * one is dropped, as are the reader's past the third and any past the fifth), { none: true }, or { error } (a plain sentence).
 * `readerNames` and `companions` (names) tell the reader's lines apart.
 */
export function parseClassifierAnswer(answer, { readerNames = [], companions = [] } = {}) {
    const text = String(answer ?? '').trim();
    if (!text) return { error: 'the answer was empty' };
    const body = extractBlock(text) ?? text;
    const lines = [];
    let own = 0;
    let bad = null;
    for (const parsed of parseChanges(body).lines) {
        if (parsed.op !== '?' || parsed.kind !== CHECK_KIND) continue;
        let line = normalizeDc(parsed.labels?.dc) ? leaveOrdinary(checkLine(parsed)) : null;   // (the answer must give a difficulty)
        if (!line) { bad ??= parsed.raw; continue; }
        const reader = isReader(line.labels.who, readerNames, companions);
        if (lines.length >= MAX_LINES || (reader && own >= MAX_READER)) continue;
        if (reader) { own += 1; line = asReader(line); }
        lines.push(line);
    }
    if (lines.length) return { lines };
    if (bad) return { error: `"${bad}" is not a usable check line (a skill word and dc: novice, apprentice, adept, expert, master, grandmaster, legend or a number)` };
    const first = body.split(/\r?\n/).map(part => part.replace(/\*\*|`/g, '').trim()).find(Boolean) ?? '';
    if (NONE.test(first)) return { none: true };
    return { error: `"${clip(first, 80)}" is neither a check line nor none` };
}

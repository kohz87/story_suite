// Cuts the pulse's text to a word and builds its "World this reply" tail line.

import { plainSlot } from '../tables.js';

// The note line is at most 40 tokens (4 chars each): the label and TAIL_CHARS of text stay under 150; BRIEF_CHARS is the version 2 narrator brief.
export const TAIL_CHARS = 128;
export const BRIEF_CHARS = 330;

// A word's line (`user`) keeps the reader's character as the macro the host fills in, as everywhere else in the prompt: plainSlot strips braces, so the
// macro is held as one code point (which no cut can split) and put back after the cut, the room it takes back counted before.
const MACRO = '{{user}}';
const HOLD = '\uE000';

/** `text` plain and cut at a word to at most `max` characters (no cut when it fits); `user`: `{{user}}` is kept whole. */
export function cutWord(text, max = TAIL_CHARS, { user = false } = {}) {
    const flat = plainSlot(user ? String(text ?? '').replaceAll(HOLD, '').replaceAll(MACRO, HOLD) : text, 400);
    const room = user ? max - (MACRO.length - 1) * flat.split(HOLD).slice(1).length : max;
    const back = line => (user ? line.replaceAll(HOLD, MACRO) : line);
    if (flat.length <= room) return back(flat);
    const cut = flat.slice(0, room);
    const space = cut.lastIndexOf(' ');
    return back((space > room / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, ''));
}

/** The tail line for an effect's text: "World this reply: …", plain and cut at a word to TAIL_CHARS; '' when there is no text. `user`: as cutWord's. */
export function worldLine(text, max = TAIL_CHARS, { user = false } = {}) {
    const body = cutWord(text, max, { user });
    return body ? `World this reply: ${body}` : '';
}

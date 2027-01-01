// The job: reading the greeting's start line for a chat's first clock: whether this reply may read it, and what the line gives on the chat's calendar and world.
// The one reader of both `chatStart` hooks (the scene's and the clock's), so they cannot disagree about whether a line is good. Pure on the view it is handed.

import { SEED_CLAIM } from '../../modules/time/tracker/time.js';
import { startInputs } from './inputs.js';
import { resolveStartLine } from './resolve.js';

/**
 * Whether the chat's start is still to be made, so a line in its greeting will be read: the chat is under the rule mark `greetingStart`, the reader
 * has written at most one message, the clock is unset and `clock:seed` is not taken. Asked of any view (the Set start window asks it too).
 */
export function startUnmade(view) {
    if (view?.rule?.('greetingStart') !== true || (view.chat?.readers ?? 0) > 1) return false;
    return !Number.isInteger(view.state?.domains?.director?.time?.minutes) && !Object.hasOwn(view.state?.meta?.claims ?? {}, SEED_CLAIM);
}

/**
 * `view` and `info` are a `chatStart` hook's. → `resolveStartLine`'s `{ greeting, place, problems, you?, money?, skills?, items? }`, or null when this reply reads no line: it does not
 * commit, it writes the greeting itself (`info.writesGreeting`), the start is no longer to be made (startUnmade), or message 0 is not the story's or
 * holds nothing like a start line.
 */
export function greetingStartOf(view, info = {}) {
    if (info?.commit !== true || info.writesGreeting === true) return null;
    const text = view?.chat?.greeting;
    if (!text || !/~\s*start/i.test(text)) return null;
    if (!startUnmade(view)) return null;
    return resolveStartLine(text, startInputs((name, args) => view.query(name, args)));
}

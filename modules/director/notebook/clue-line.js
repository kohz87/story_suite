// A clue's line as the world pulse tells it, the `~ clue` line that says it was shown, and the clue hidden where the reader reads what was sent.
//
// `~ clue <key>#<n> | quote: "…"`: the narrator showed the clue the pulse gave this very reply (its entry's `of`), and the quote (eight letters or more)
// stands in the reply's own text. It writes `notebook.seen`; the line's own change, so a swipe, an edit or a Re-read decides it again. It reads no switch.

import { secretEventsShown } from '../../people/core/core-prompts-capture.js';
import { resultsOf } from '../../world/pulse/effects-parts/results.js';
import { readReady } from '../ready/domain.js';
import { signLine } from '../ready/signs.js';
import { LIMITS, readNotebook } from './domain.js';

const FIELDS = ['made', 'edits', 'marks', 'clues', 'seen'];

/** The line of a clue (its words, then how to show it and the line to write); `id`: the clue's `<key>#<n>`. */
export const clueLine = (text, id) => `${signLine(text)} Then write: ~ clue ${id} | quote: "that sentence".`;

/** `notebook[name][id] = turn` (name 'clues' or 'seen'), the oldest taken out past its limit (only while it is there, as a deleted reply may have taken it). */
export function markTurn(ctx, name, id, turn) {
    const draft = ctx.draft('notebook');
    for (const field of FIELDS) draft[field] ??= {};   // (the first write of a deferred domain)
    draft[name][id] = turn;
    const others = Object.keys(draft[name]).filter(key => key !== id);
    if (others.length < LIMITS[name]) return;
    const [oldest] = others.sort((a, b) => draft[name][a] - draft[name][b] || (a < b ? -1 : 1));
    ctx.ifThere('notebook', `/${name}/${oldest}`);
    delete draft[name][oldest];
}

/** The line's applier. The grammar line is in the clue's own line, so the kind has none of its own in the prompt. */
export function clueCheck(ctx, line) {
    const read = name => { try { return ctx.read(name) ?? null; } catch { return null; } };
    const { now } = readReady(read('ready'));
    // (this reply's own entry: the ask that ran for it, and the pulse's result at the same place)
    const entry = now && now.sid && now.sid === ctx.reply?.sid ? resultsOf(read('director')).findLast(item => item.at === now.at) : null;
    if (typeof entry?.of !== 'string') return ctx.fail('REFUSED', '~ clue: no clue was shown in this reply.');
    if (String(line?.name ?? '').trim().toLowerCase() !== entry.of.toLowerCase()) return ctx.fail('REFUSED', '~ clue: that is not the clue shown in this reply.');
    const quote = Object.entries(line?.labels ?? {}).find(([label]) => label.trim().toLowerCase() === 'quote')?.[1];
    if (!secretEventsShown({ secretEvents: ['clue'], secretEventEvidence: { clue: quote } }, ctx.chat?.reply ?? '').length) return ctx.fail('REFUSED', '~ clue: no quote found in this reply.');
    if (!Object.hasOwn(readNotebook(read('notebook')).seen, entry.of)) markTurn(ctx, 'seen', entry.of, now.turn);
    return { summary: '', narrate: false, data: { clue: entry.of } };
}

const SHOWN = /(World this reply: )[^\n]*?( Show this in one sentence, in passing,)/g;

/** Any text with the words of a clue or a small sign replaced by "1 hidden note" (pages of what was sent, Model calls, the Inspector); the rest as it is. */
export const hideClue = text => (typeof text === 'string' ? text.replace(SHOWN, (_, before, after) => `${before}1 hidden note.${after}`) : text);

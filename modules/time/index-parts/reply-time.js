// `time.replyLines`: the story time one reply passed, as its change lines: "11:20 → 11:40 (+20 min)", and each skip it refused that is not a time line (a time line's own notices are its card, time-card.js). Built only from the reply's own receipts and the clock of the state asked on.

import { problemList } from '../tracker/domain-parts/problems.js';
import { refusedLine } from '../tracker/tracker-queries-parts/reply-refused.js';
import { DAY_MINUTES } from '../tracker/time-parts/limits.js';

const MOVERS = new Set(['capture.time', 'director.advance']);
const isInt = value => Number.isSafeInteger(value);

// Whether none of a mover's line was used. A time line says so on its receipt; a refused clock face (`kind: 'same'`) is read again on replay,
// so it was used when the clock now stands on that face.
function unused(receipt, problems, now) {
    if (receipt.type !== 'capture.time') return Boolean(refusedLine(receipt, problems));
    const { lineRefused, kind, to } = receipt.data;
    const faceUsed = kind === 'same' && isInt(to) && isInt(now) && (now - to) % DAY_MINUTES === 0;
    return lineRefused === true && !faceUsed;
}

const two = value => String(value).padStart(2, '0');
const face = minutes => {
    const of = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
    return `${two(Math.floor(of / 60))}:${two(of % 60)}`;
};
const span = minutes => {
    const parts = [[Math.floor(minutes / DAY_MINUTES), 'd'], [Math.floor((minutes % DAY_MINUTES) / 60), 'h'], [minutes % 60, 'min']];
    return parts.filter(([n]) => n > 0).map(([n, unit]) => `${n} ${unit}`).join(' ');
};

// The clock as the reply left it and as it began. The end is the replayed clock of the state asked on (`now`). The start is `before` when the caller
// gives it (the replayed clock after the message before; null: no clock yet). Without it, a reply of moves only starts at the end less its moves; after
// a set, what the receipt read then may be stale (an earlier reply edited or deleted since), so no start is said.
function clockSpan(moves, now, edited, before) {
    const end = !edited && isInt(now) ? now : moves.at(-1).data.minutes;
    if (before !== undefined) return { start: isInt(before) ? before : null, end };
    const relative = moves.every(({ type, data }) => (type === 'director.advance' || data.kind === 'move') && isInt(data.from));
    return { start: relative ? end - moves.reduce((sum, { data }) => sum + data.minutes - data.from, 0) : null, end };
}

function timeLine(moves, now, edited, before) {
    const { start, end } = clockSpan(moves, now, edited, before);
    if (!isInt(end) || start === end) return null;
    const line = start === null ? face(end) : `${face(start)} → ${face(end)}${end > start ? ` (+${span(end - start)})` : ''}`;
    // The world's own hour for a reply that told no time says why.
    const own = moves.every(({ data }) => data.cause === 'world-clock');
    return { glyph: 'clock', line, detail: own ? String(moves[0].data.reason ?? '') || null : null, applied: true, receipts: moves.map(receipt => receipt.id) };
}

/** `time.replyLines({ index, since? })` (`since`: { index, minutes }, the clock before reply `index`; used only for that reply) → [{ glyph, line, detail, applied, receipts }]: the time reply `index` passed (one line), then the other skips it did not use. */
export function replyTimeLines(state, args, tools) {
    let entries = [];
    try { entries = tools?.receipts?.() ?? []; } catch { entries = []; }
    const own = entries.filter(entry => entry?.index === args?.index && entry.receipt).map(entry => entry.receipt);
    const clock = own.filter(receipt => MOVERS.has(receipt.type) && receipt.cause !== 'ui' && receipt.data);
    const problems = problemList(state?.domains?.director);
    const now = state?.domains?.director?.time?.minutes;
    const refused = clock.filter(receipt => receipt.type !== 'capture.time').map(receipt => refusedLine(receipt, problems)).filter(Boolean);
    const moves = clock.filter(receipt => isInt(receipt.data.minutes) && !unused(receipt, problems, now));
    // The reader set the clock on this reply afterwards: the state's clock is theirs, not the reply's.
    const edited = own.some(receipt => receipt.type === 'director.clock');
    const before = args?.since && args.since.index === args.index ? args.since.minutes : undefined;
    const passed = moves.length ? timeLine(moves, now, edited, before) : null;
    return [...(passed ? [passed] : []), ...refused];
}

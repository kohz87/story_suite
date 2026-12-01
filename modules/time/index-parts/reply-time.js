// `time.replyLines`: the story time one reply passed, as its change lines: "11:20 → 11:40 (+20 min)", and each time line it refused. Built only from the reply's own receipts and the clock of the state asked on.

import { problemList } from '../tracker/domain-parts/problems.js';
import { refusedLine } from '../tracker/tracker-queries-parts/reply-refused.js';
import { DAY_MINUTES } from '../tracker/time-parts/limits.js';

const MOVERS = new Set(['capture.time', 'director.advance']);
const isInt = value => Number.isSafeInteger(value);

const two = value => String(value).padStart(2, '0');
const face = minutes => {
    const of = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
    return `${two(Math.floor(of / 60))}:${two(of % 60)}`;
};
const span = minutes => {
    const parts = [[Math.floor(minutes / DAY_MINUTES), 'd'], [Math.floor((minutes % DAY_MINUTES) / 60), 'h'], [minutes % 60, 'min']];
    return parts.filter(([n]) => n > 0).map(([n, unit]) => `${n} ${unit}`).join(' ');
};

// The clock as the reply left it and as it began. The end is the replayed clock of the state asked on (`now`). When every write was a move, the start
// is that end less the moves, so it follows an earlier reply that was edited or deleted; after a set, it is the clock the first receipt read.
function clockSpan(moves, now, edited) {
    const last = moves.at(-1).data;
    const end = !edited && isInt(now) ? now : last.minutes;
    const relative = moves.every(({ type, data }) => type === 'director.advance' || data.kind === 'move');
    const read = moves.map(({ data }) => data.from);
    if (relative && read.every(isInt)) return { start: end - moves.reduce((sum, { data }) => sum + data.minutes - data.from, 0), end };
    return { start: isInt(read[0]) ? read[0] : null, end };
}

function timeLine(moves, now, edited) {
    const { start, end } = clockSpan(moves, now, edited);
    if (!isInt(end) || start === end) return null;
    const line = start === null ? face(end) : `${face(start)} → ${face(end)}${end > start ? ` (+${span(end - start)})` : ''}`;
    return { glyph: 'clock', line, detail: null, applied: true, receipts: moves.map(receipt => receipt.id) };
}

/** `time.replyLines({ index })` → [{ glyph, line, detail, applied, receipts }]: the time reply `index` passed (one line), then the time lines it did not use. */
export function replyTimeLines(state, args, tools) {
    let entries = [];
    try { entries = tools?.receipts?.() ?? []; } catch { entries = []; }
    const own = entries.filter(entry => entry?.index === args?.index && entry.receipt).map(entry => entry.receipt);
    const clock = own.filter(receipt => MOVERS.has(receipt.type) && receipt.cause !== 'ui' && receipt.data);
    const problems = problemList(state?.domains?.director);
    const refused = clock.map(receipt => refusedLine(receipt, problems)).filter(Boolean);
    const moves = clock.filter(receipt => isInt(receipt.data.minutes) && !refusedLine(receipt, problems));
    // The reader set the clock on this reply afterwards: the state's clock is theirs, not the reply's.
    const edited = own.some(receipt => receipt.type === 'director.clock');
    const passed = moves.length ? timeLine(moves, state?.domains?.director?.time?.minutes, edited) : null;
    return [...(passed ? [passed] : []), ...refused];
}

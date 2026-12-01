// Story Director v2, tracker part: applies a story-told time line (`~ time <date>`, `! time +2h`) to the story clock.

import { addProblem, replyDraft } from '../domain.js';
import { calendarOf, lineStretch, maxJumpMinutes, packCalendarOf, sameStretch, settingsFrom, splitTimeLine, timeAfter } from '../time.js';
import { clockFaceAfter, dayKey, skipTarget } from '../time-parts/clock-face.js';
import { clockToRead, clockWords } from '../time-parts/default-start.js';
import { DAY_MINUTES } from '../time-parts/limits.js';
import { timeNotUsedData, unreadReason } from '../not-used-time.js';
import { KEY_CHARS } from './limits.js';
import { beginTurn } from './reply.js';
import { lineText } from './text.js';
import { slotValue } from '../../../rpg/slot.js';

/** `apply(ctx, line)` for `time` lines: `~ time <date, clock time>`, `! time +2h`. */
export function applyTimeLine(ctx, line) {
    // "~ time <date> · ! time +2h" on one line is the two lines (the same stretch counts once: timeLine). One command writes one clock op, so
    // its receipt says that op: `from` the clock before the command (the first part that read one), `kind` 'set' if any part set it.
    // A joined line writes one op through plain sets only (a set and an anchored set on one path are a conflict in Story Block).
    const pieces = splitTimeLine(line);
    const parts = pieces.map((part, n) => timeLine(ctx, part, n > 0, pieces.length === 1));
    const last = parts.at(-1);
    if (parts.length < 2) return noted(last.result, line, [last.note]);
    const results = parts.map(part => part.result);
    const from = results.map(part => part.data.from).find(Number.isSafeInteger);
    const kind = results.some(part => part.data.kind === 'set') ? 'set' : 'move';
    // Each part's reason (a clamp, a refusal) goes to the Problems list, not only the last part's.
    const problem = results.map(part => part.problem).filter(Boolean).join(' ');
    const merged = { ...last.result, data: { ...last.result.data, kind, ...(Number.isSafeInteger(from) ? { from } : {}) }, ...(problem ? { problem } : {}) };
    return noted(merged, line, parts.map(part => part.note));
}

// The receipt with what its line left unused and how far it moved the date (not-used-time.js): `notes`, one for each part of the line. The date
// moved from the clock before the first part to the receipt's minute; the line counts as not used at all only when every part was refused.
// Display data only: nothing replays from it.
function noted(result, line, notes) {
    const reason = [...new Set(notes.map(note => note.reason).filter(Boolean))].join(' ');
    const extra = timeNotUsedData({ calendar: notes[0].calendar, line: lineText(line), reason, from: notes[0].from, to: result.data.minutes, refused: notes.every(note => note.refused) });
    return { ...result, data: { ...result.data, ...extra } };
}

// → { result, note: { calendar, reason, refused, from } } (`from`: the clock before the line, null when its date was not known yet).
// `again`: the second half of a joined line, which is the same line (the same place in the reply), not a new reply.
function timeLine(ctx, line, again = false, anchorable = true) {
    const director = ctx.draft('director');
    // `from`: the clock when this reply's first Director line was read. maxJump holds for the whole
    // reply, so a reply that repeats "! time +30d" moves the clock 30 days in all (C2-5).
    const turn = (again && replyDraft(director)) || beginTurn(director, ctx, line);
    const { from } = turn;
    const settings = settingsFrom(typeof ctx.settings === 'function' ? ctx.settings() : ctx.settings);
    const calendar = calendarOf(settings, packCalendarOf(ctx.query));
    // A reply marked `clockFace` (Story Block's rule marks) reads its time lines by the clock-face rules: a clock face is today's time, nothing moves back.
    const faced = Array.isArray(ctx.carrier?.rules) && ctx.carrier.rules.includes('clockFace');
    const read = faced ? clockFaceAfter : timeAfter;
    // `openDay`: the day a jump landed on (stored, so a replay reads the same); the next time line on it may set any clock time there.
    // `soft`: the fallback minutes the clock still stands on (world events); a clock face may go back over them.
    const fallback = slotValue(director.time.soft);
    const soft = fallback?.at === director.time.minutes && Number.isSafeInteger(fallback.minutes) ? fallback.minutes : 0;
    const options = { maxJump: maxJumpMinutes(settings), from, ...(faced ? { openDay: director.time.openDay ?? null, ...(soft > 0 ? { soft } : {}) } : {}) };
    const stretch = lineStretch(line);
    // The same stretch of time counts once: a date and a "+X" within 15 minutes of the gap from where
    // the reply began, in either order, are one stretch, and the date is the one that is used.
    if (stretch !== null && Number.isSafeInteger(turn.setAt) && Number.isSafeInteger(from) && sameStretch(stretch, turn.setAt - from)) {
        const kept = director.time.minutes;
        return {
            result: { summary: `Story time: ${calendar.format(kept)}.`, narrate: false, data: { minutes: kept, from: kept, kind: 'move' } },
            note: { calendar, reason: 'This reply\'s date already covers the same stretch of time, so it was counted once.', refused: true, from: kept },
        };
    }
    let next = null;
    if (stretch === null && turn.advanced > 0 && Number.isSafeInteger(from)) {
        const alone = read(line, from, calendar, options);
        if (alone.set && !alone.error && sameStretch(turn.advanced, alone.minutes - from)) next = alone;
    }
    // No clock yet (no pack start): a line with no date reads from the calendar's default start and sets the clock there (clockToRead).
    const base = clockToRead(calendar, director.time, line);
    // A stretch ("! time +5m") of the same reply after the world's fallback hour counts from before it: the fallback minutes were untold, and the story's own stretch replaces them (a clock face already goes back over them).
    const own = soft > 0 && typeof fallback.sid === 'string' && fallback.sid === (ctx.carrier?.sid ?? ctx.reply?.sid) && Number.isSafeInteger(fallback.own) ? Math.min(fallback.own, soft) : 0;
    const origin = stretch !== null && own > 0 && Number.isSafeInteger(base.from) ? base.from - own : base.from;
    const fromNow = next === null ? read(line, origin, calendar, options) : null;
    next ??= fromNow;
    if (base.set && fromNow !== null && !fromNow.error) next = { ...fromNow, set: true, held: undefined, problem: undefined };
    if (!next.error && Number.isSafeInteger(next.minutes)) {
        if (stretch !== null) turn.advanced = (turn.advanced ?? 0) + stretch;
        else if (next.set) turn.setAt = next.minutes;
    }
    if (next.problem) addProblem(director, ctx, { kind: 'time', severity: 'warn', key: String(line?.name ?? '').slice(0, KEY_CHARS), op: line?.op, text: next.problem });
    // An anchored set (`ctx.anchored`, Story Block rule h) follows a clock that an earlier edit or delete moved, as a fresh telling of the line would.
    // Only read from the clock as it stands (not the reply's start), and only where Story Block has it.
    const anchoring = anchorable && faced && typeof ctx.anchored === 'function' && Number.isSafeInteger(director.time.minutes);
    if (next.error) {
        addProblem(director, ctx, { kind: 'time', severity: 'warn', key: String(line?.name ?? '').slice(0, KEY_CHARS), op: line?.op, text: next.error });
        const now = director.time.minutes;
        const note = { calendar, reason: next.error, refused: true, from: now };
        // A refused `~` clock face keeps its mark: after an edit that moves the day it is today's face on the new day (the clock stays when it is not).
        if (anchoring && Number.isSafeInteger(next.face)) {
            ctx.anchored('director', '/time/minutes', { period: DAY_MINUTES, roll: 'same', to: next.face });
            return { result: { summary: `Director: ${lineText(line)} (not used)`, narrate: false, data: { minutes: now, from: now, kind: 'same', to: next.face }, problem: next.error }, note };
        }
        // `problem`: why the line was not used, for the Problems list (W12; Story Block keeps it out of the receipt, so replay is unchanged).
        return { result: { summary: `Director: ${lineText(line)} (not used)`, narrate: false, data: { minutes: now, kind: 'move' }, problem: next.error }, note };
    }
    const before = director.time.minutes;
    // No days are told from or to a date the story has not given (the default start, and the first date after it).
    const dateKnown = director.time.fromDefault !== true && !base.set;
    // A date or a skip that was read may still have passed over words of the line (a stretch is read whole or not at all).
    const words = [line?.name, line?.text].map(part => String(part ?? '').trim()).filter(Boolean).join(' ');
    const unread = stretch === null ? unreadReason(calendar, words, calendar.parse(words, { reference: next.minutes }), faced && line.op === '!' && skipTarget(words, before, calendar) !== null) : '';
    if (next.minutes !== before) director.time.minutes = next.minutes;
    // A time line the story told ends the fallback's soft minutes (written only by the world's clock fallback).
    if (director.time.soft !== undefined) delete director.time.soft;
    // The marker that the clock came from the calendar's default start: set by the first date-less line, cleared by the first date.
    if (base.set && director.time.fromDefault !== true) director.time.fromDefault = true;
    else if (base.floating && next.set && director.time.fromDefault === true) director.time.fromDefault = false;
    // A date sets the clock: stored as a set (Story Block's ctx.absolute, SPEC §2.2), so it stays exact
    // when an earlier reply that moved the clock is deleted, and later moves add on top. An older Story
    // Block without it stores the set as a move.
    if (faced) {
        const openDay = dayKey(next.minutes) !== dayKey(before) && Number.isSafeInteger(before) ? dayKey(next.minutes) : null;
        if (openDay !== (director.time.openDay ?? null)) director.time.openDay = openDay;
    }
    const roll = anchoring && next.set && !next.held && next === fromNow ? next.roll : undefined;
    const set = Boolean(next.set) && !roll && typeof ctx.absolute === 'function';
    if (roll) ctx.anchored('director', '/time/minutes', { period: DAY_MINUTES, roll });
    else if (set) ctx.absolute('director', '/time/minutes');
    // `kind`: the op the receipt describes, as Story Block replays it (a move: `from` → `minutes`; a set: the stored minute; 'same' / 'after' / 'day': an anchored set).
    return {
        result: {
            summary: `Story time: ${clockWords(calendar, next.minutes, director.time.fromDefault === true)}.`,
            narrate: false,
            data: { minutes: next.minutes, from: before, kind: roll ?? (set ? 'set' : 'move'), ...(next.held ? { held: next.held } : {}) },
            // A jump cut to the longest time jump says so in the Problems list (W11).
            ...(next.problem ? { problem: next.problem } : {}),
        },
        note: { calendar, reason: [next.problem, unread].filter(Boolean).join(' '), refused: false, from: dateKnown ? before : null },
    };
}

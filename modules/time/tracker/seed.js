// Story Director v2, tracker part: the story clock set from a start date (MODULES §F21,
// Story Block's query `packs.calendar` → `{ pack, era, months, start }`; in pack format 4 the start is the selected world's `start.date`,
// read on the game's calendar, which a chat with a frame takes from the frame: time-parts/calendar.js).
//
// A chat whose story has not set the time yet, with a start (`{ year, month, day, hour, minute }`), starts on that date: before the reply is written the
// hook commits `director.seed` as a `system` receipt, so deadlines, beats and events on dates work
// from the first reply. Once per line of history (claim `clock:seed`); the story's own `~ time`
// line moves it from there as usual. Nothing happens when the date is not on the chat's calendar
// (the reader chose their own calendar without the game's months).
//
// A prologue: with the setting `prologueYears` (0..30) a new chat (the reader has written one message at most) begins on the same month and day that many years earlier. The
// setting is read once, by the hook, into the seed's payload (`yearsBefore`): the stored seed carries it, so a later change of the setting moves no chat.
// Under the rule mark `prologueStart` the payload also carries `leaveStart`: such a chat does not keep the pack's start place (`scene.leaveStart`). A stored seed
// without it (an older chat's) keeps the place.

import { SEED_CLAIM, calendarOf, packCalendarOf, settingsFrom, startMinutes } from './time.js';
import { MAX_PROLOGUE_YEARS } from './time-parts/limits.js';

export const SEED = 'director.seed';

const settingsOf = source => settingsFrom(typeof source === 'function' ? source() : source);

function fail(ctx, code, message) {
    ctx.fail(code, message);
    // ctx.fail throws; this is only for a ctx that does not.
    const error = new Error(message);
    error.code = code;
    throw error;
}

/** The id of the selected world (the start date is its), or null: no world, or no packs part. */
function worldIdOf(query) {
    try {
        const picked = typeof query === 'function' ? query('packs.selected', {}) : null;
        return typeof picked?.world === 'string' && picked.world ? picked.world : null;
    } catch {
        return null;
    }
}

const yearsOk = value => Number.isInteger(value) && value >= 1 && value <= MAX_PROLOGUE_YEARS;

// `start` moved `years` back: the same month and day, or the month's last day where that year has no such day (29 February → 28 February).
function earlier(calendar, start, years) {
    const name = String(start.month ?? '').trim().toLowerCase();
    const month = calendar.config.months.findIndex(entry => entry.name.toLowerCase() === name);
    const year = start.year - years;
    return startMinutes(calendar, { ...start, year, day: Math.min(start.day, calendar.daysInMonth(year, month)) });
}

/** Where a seed would set the clock: `{ minutes, calendar, pack }` (`pack`: the packs calendar answer), or null when there is nothing to seed. */
export function seedFor(director, settings, query, yearsBefore = 0) {
    if (!director || Number.isInteger(director.time?.minutes)) return null;
    const pack = packCalendarOf(query);
    if (!pack?.start) return null;
    const calendar = calendarOf(settings, pack);
    const start = startMinutes(calendar, pack.start);
    const minutes = start !== null && yearsOk(yearsBefore) ? earlier(calendar, pack.start, yearsBefore) : start;
    return minutes === null ? null : { minutes, calendar, pack, from: worldIdOf(query) ?? pack.pack ?? null };
}

// The pack's start place as a new chat was given it, or null (no pack start place, or no scene part).
function startPlaceOf(query) {
    try { return (typeof query === 'function' ? query('packs.start', {})?.scene?.place : null) ?? null; } catch { return null; }
}

/** `director.seed` (cause `system`, from the hook; payload `{}`, or `{ yearsBefore, leaveStart? }` for a prologue): the clock set to the pack's start, or that many years before it. */
export function seedCommand(ctx, payload = {}) {
    const director = ctx.draft('director');
    if (Number.isInteger(director.time?.minutes)) fail(ctx, 'REFUSED', 'The story time is already set.');
    const years = payload?.yearsBefore;
    if (years !== undefined && !yearsOk(years)) fail(ctx, 'INVALID', `yearsBefore is a whole number from 1 to ${MAX_PROLOGUE_YEARS}.`);
    const seed = seedFor(director, settingsOf(ctx.settings), ctx.query, years);
    if (!seed) fail(ctx, 'REFUSED', 'No world gives a start date on this calendar.');
    if (!ctx.claim(SEED_CLAIM)) fail(ctx, 'CLAIMED', 'The story clock was already set from the start date.');
    director.time.minutes = seed.minutes;
    const place = years && payload.leaveStart === true ? startPlaceOf(ctx.query) : null;
    if (place) ctx.call('scene.leaveStart', { place });
    return {
        summary: `Story time: ${seed.calendar.format(seed.minutes)} (${years ? `${years} year${years === 1 ? '' : 's'} before ` : ''}the start of ${seed.from ?? 'the pack'}).`,
        // The Director note gives the time every reply; nothing to narrate.
        narrate: false,
        data: { minutes: seed.minutes, pack: seed.from, ...(years ? { yearsBefore: years } : {}) },
    };
}

/** `beforeGenerate(view)`: `{ commands: [director.seed] }` while the clock is unset and a pack has a start. */
export function seedHook(view) {
    const state = view?.state;
    const director = state?.domains?.director;
    if (!director || Number.isInteger(director.time?.minutes)) return undefined;
    if (Object.hasOwn(state?.meta?.claims ?? {}, SEED_CLAIM)) return undefined;
    const settings = settingsOf(view.settings);
    if (!seedFor(director, settings, view.query)) return undefined;
    // Only a chat that is just beginning goes back: one the reader has written more in began without it.
    const years = (view.chat?.readers ?? 0) <= 1 && yearsOk(settings.prologueYears) ? settings.prologueYears : 0;
    const leave = years && view.rule?.('prologueStart') === true;
    return { lines: [], commands: [{ type: SEED, payload: years ? { yearsBefore: years, ...(leave ? { leaveStart: true } : {}) } : {} }] };
}

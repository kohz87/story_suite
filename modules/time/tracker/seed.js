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
// A greeting's start line (core/start-line.js) gives the first date instead: the `chatStart` hook commits `director.seed { greeting }`, the parsed numbers, before
// any beforeGenerate hook runs. A seed stored with `yearsBefore` (the removed setting `prologueYears`) still gives the clock it gave.

import { greetingStartOf } from '../../../core/start-line.js';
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
function seedFor(director, settings, query, yearsBefore = 0) {
    if (!director || Number.isInteger(director.time?.minutes)) return null;
    const pack = packCalendarOf(query);
    if (!pack?.start) return null;
    const calendar = calendarOf(settings, pack);
    const start = startMinutes(calendar, pack.start);
    const minutes = start !== null && yearsOk(yearsBefore) ? earlier(calendar, pack.start, yearsBefore) : start;
    return minutes === null ? null : { minutes, calendar, pack, from: worldIdOf(query) ?? pack.pack ?? null };
}

// `director.seed { greeting: { year, month (from 1), day, hour, minute } }`: the clock set to a greeting's start line, from the chatStart step only (ctx.chatStart).
function seedFromGreeting(ctx, director, greeting) {
    if (ctx.chatStart !== true) fail(ctx, 'REFUSED', 'The clock a greeting starts on is set by Story Block before the first reply.');
    const calendar = calendarOf(settingsOf(ctx.settings), packCalendarOf(ctx.query));
    const month = Number.isInteger(greeting?.month) ? calendar.config.months[greeting.month - 1]?.name : undefined;
    const minutes = month === undefined ? null : startMinutes(calendar, { ...greeting, month });
    if (minutes === null) fail(ctx, 'INVALID', 'The greeting\'s date is not a date on this story\'s calendar.');
    if (!ctx.claim(SEED_CLAIM)) fail(ctx, 'CLAIMED', 'The story clock was already set from the start date.');
    director.time.minutes = minutes;
    return { summary: `Story time: ${calendar.format(minutes)} (from the greeting).`, narrate: false, data: { minutes, pack: worldIdOf(ctx.query), greeting: true } };
}

/**
 * `director.seed` (cause `system`, from the hooks): payload `{}`, the clock set to the pack's start; `{ greeting }`, to the greeting's start line (seedFromGreeting);
 * `{ yearsBefore }` (stored by an earlier release), that many years before the pack's start.
 */
export function seedCommand(ctx, payload = {}) {
    const director = ctx.draft('director');
    if (Number.isInteger(director.time?.minutes)) fail(ctx, 'REFUSED', 'The story time is already set.');
    if (payload?.greeting !== undefined) return seedFromGreeting(ctx, director, payload.greeting);
    const years = payload?.yearsBefore;
    if (years !== undefined && !yearsOk(years)) fail(ctx, 'INVALID', `yearsBefore is a whole number from 1 to ${MAX_PROLOGUE_YEARS}.`);
    const seed = seedFor(director, settingsOf(ctx.settings), ctx.query, years);
    if (!seed) fail(ctx, 'REFUSED', 'No world gives a start date on this calendar.');
    if (!ctx.claim(SEED_CLAIM)) fail(ctx, 'CLAIMED', 'The story clock was already set from the start date.');
    director.time.minutes = seed.minutes;
    return {
        summary: `Story time: ${seed.calendar.format(seed.minutes)} (${years ? `${years} year${years === 1 ? '' : 's'} before ` : ''}the start of ${seed.from ?? 'the pack'}).`,
        // The Director note gives the time every reply; nothing to narrate.
        narrate: false,
        data: { minutes: seed.minutes, pack: seed.from, ...(years ? { yearsBefore: years } : {}) },
    };
}

/** `beforeGenerate(view, info)`: `{ commands: [director.seed] }` while the clock is unset and a pack has a start; never while the greeting is being written. */
export function seedHook(view, info = {}) {
    if (info?.writesGreeting === true) return undefined;
    const state = view?.state;
    const director = state?.domains?.director;
    if (!director || Number.isInteger(director.time?.minutes)) return undefined;
    if (Object.hasOwn(state?.meta?.claims ?? {}, SEED_CLAIM)) return undefined;
    if (!seedFor(director, settingsOf(view.settings), view.query)) return undefined;
    return { lines: [], commands: [{ type: SEED, payload: {} }] };
}

/** `chatStart(view, info)`: `{ commands: [director.seed { greeting }] }` when the greeting has a usable start line (its problems and its other fields are the scene's: scene/start-place.js). */
export function seedStartHook(view, info) {
    if (!view?.state?.domains?.director) return undefined;
    const greeting = greetingStartOf(view, info)?.greeting;
    return greeting ? { commands: [{ type: SEED, payload: { greeting } }] } : undefined;
}

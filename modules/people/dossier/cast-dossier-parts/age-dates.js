// The story dates an age is counted from, on NPC State's calendar, as one query function answers them: the day the world starts (a pack's ages are as
// of that day, not the meeting) and today, with the clock a reply's own work is pinned to.
import { getActiveCalendarConfig, storyClockDate, storyStartDate } from '../../calendar/calendar.js';
import { packCalendarOf } from '../../../time/tracker/time.js';

const asker = ask => (name, args = {}) => { try { return ask(name, args) ?? null; } catch { return null; } };

/** `ask(name, args)` → Story Block's query answer. → the story's clock `{ minutes, calendar }`, or null: unset, or a time with no date yet (`fromDefault`). */
export function replyClock(ask) {
    const query = asker(ask);
    const time = query('director.time');
    const calendar = Number.isSafeInteger(time?.minutes) && time.fromDefault !== true ? query('director.calendar') : null;
    return Array.isArray(calendar?.months) ? { minutes: time.minutes, calendar } : null;
}

// The world's start date on the chat's calendar: the start Story Director reads for this chat (its frame). With another game selected since, that
// lookup gives no start, so the same world's own date is read on the chat's calendar, its month a number of that calendar. A date the calendar has
// not got falls back to the calendar's first day, as Story Block's own pairing does (packs/content-parts/tables.js).
function worldStartOn(query, calendar) {
    const framed = packCalendarOf(query)?.start;
    if (framed) return framed;
    const frame = query('packs.frame');
    const own = frame?.set === true && frame.world ? query('packs.worldStart') : null;
    if (!own || own.world !== frame.world.pack || !calendar.months.length) return null;
    const { year, month, day } = own.date;
    const found = calendar.months[month - 1];
    return found && day <= found.days ? { year, month: found.name, day } : { year, month: calendar.months[0].name, day: 1 };
}

/** → `{ worldStart, today }`, each a date or null, and Story Director's `calendar` when there is one. */
export function castAgeDates(ask) {
    const query = asker(ask);
    const calendar = query('director.calendar');
    if (!Array.isArray(calendar?.months)) return { worldStart: null, today: null };
    const config = getActiveCalendarConfig();
    return {
        worldStart: storyStartDate(worldStartOn(query, calendar), calendar, config),
        today: storyClockDate(replyClock(ask), config),
        calendar,
    };
}

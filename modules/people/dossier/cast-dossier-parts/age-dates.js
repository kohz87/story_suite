// The two story dates a pack person's age is counted from, on NPC State's calendar, as one query function answers them: the day the world starts
// (a pack's ages are as of that day, not the meeting) and today.
import { getActiveCalendarConfig, storyClockDate, storyStartDate } from '../../calendar/calendar.js';

/** `ask(name, args)` → Story Block's query answer (or null / a throw). → `{ worldStart, today }`, each a date or null. */
export function castAgeDates(ask) {
    const query = (name, args = {}) => { try { return ask(name, args) ?? null; } catch { return null; } };
    const calendar = query('director.calendar');
    if (!Array.isArray(calendar?.months)) return { worldStart: null, today: null };
    const config = getActiveCalendarConfig();
    const minutes = query('director.time')?.minutes;
    return {
        worldStart: storyStartDate(query('packs.calendar')?.start, calendar, config),
        today: Number.isSafeInteger(minutes) ? storyClockDate({ minutes, calendar }, config) : null,
    };
}

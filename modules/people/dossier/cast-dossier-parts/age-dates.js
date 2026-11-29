// The story dates an age is counted from, on NPC State's calendar, as one query function answers them: the day the world starts (a pack's ages are as
// of that day, not the meeting) and today, with the clock a reply's own work is pinned to.
import { getActiveCalendarConfig, storyClockDate, storyStartDate } from '../../calendar/calendar.js';
import { packCalendarOf } from '../../../time/tracker/time.js';

const GREGORIAN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const asker = ask => (name, args = {}) => { try { return ask(name, args) ?? null; } catch { return null; } };

/** `ask(name, args)` → Story Block's query answer. → the story's clock `{ minutes, calendar }`, or null: unset, or a time with no date yet (`fromDefault`). */
export function replyClock(ask) {
    const query = asker(ask);
    const time = query('director.time');
    const calendar = Number.isSafeInteger(time?.minutes) && time.fromDefault !== true ? query('director.calendar') : null;
    return Array.isArray(calendar?.months) ? { minutes: time.minutes, calendar } : null;
}

// The world's start date on the chat's calendar: the start Story Director reads for this chat (its frame). With another game selected since, that
// lookup gives no start, so the same world's start is read by its month number (the built-in reading names month n by the nth Gregorian month).
function worldStartOn(query, calendar) {
    const framed = packCalendarOf(query)?.start;
    if (framed) return framed;
    const frame = query('packs.frame');
    const own = frame?.set === true && frame.world ? query('packs.calendar', { builtIn: true }) : null;
    if (own?.builtIn !== true || own.world !== frame.world.pack) return null;
    const month = calendar.months[GREGORIAN.indexOf(String(own.start?.month ?? '').toLowerCase())];
    return month ? { ...own.start, month: month.name } : null;
}

/** → `{ worldStart, today }`, each a date or null. */
export function castAgeDates(ask) {
    const query = asker(ask);
    const calendar = query('director.calendar');
    if (!Array.isArray(calendar?.months)) return { worldStart: null, today: null };
    const config = getActiveCalendarConfig();
    return {
        worldStart: storyStartDate(worldStartOn(query, calendar), calendar, config),
        today: storyClockDate(replyClock(ask), config),
    };
}

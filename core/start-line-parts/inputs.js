// The job: what a start line is read against, asked of the chat through a query: its calendar and the selected world's start, places and regions. Pure on the query.

import { makeCalendar } from '../../modules/time/calendar.js';
import { calendarOf, packCalendarOf } from '../../modules/time/tracker/time.js';

/**
 * `query(name, args)` is a view's. → `{ calendar, start, world, places, regions }` as resolveStartLine takes them: the calendar is the one
 * `director.calendar` answers (the same settings and game as `director.seed` reads), with no Director to ask the game's own; `start` is the world's
 * `start.date` or null; `world` the selected world's id or null. A query that throws is a gap.
 */
export function startInputs(query) {
    const ask = name => { try { return query(name, {}); } catch { return null; } };
    const rows = kind => { try { const found = query('packs.content', { kind }); return Array.isArray(found) ? found : []; } catch { return []; } };
    const config = ask('director.calendar');
    const calendar = config ? makeCalendar(config) : calendarOf({}, packCalendarOf((name, args) => query(name, args)));
    return { calendar, start: ask('packs.worldStart')?.date ?? null, world: ask('packs.selected')?.world ?? null, places: rows('places'), regions: rows('regions') };
}

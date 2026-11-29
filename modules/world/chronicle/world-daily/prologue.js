// World events, the prologue start: whether a chat's first world step is before the world's start date, so `start.world` has to wait for it. Pure on the view.
// Only a chat under the `prologueStart` rule mark asks; the start date is the one the clock is seeded from (the chat's frame calendar).

import { makeCalendar } from '../../../time/calendar.js';
import { packCalendarOf, startMinutes } from '../../../time/tracker/time.js';
import { ask } from '../queries-parts/shared-ask.js';

const DAY = 1440;

/** The world's start day when the chat is under the rule and `minutes` (the clock now) is on an earlier day, else null. */
export function prologueUntil(view, minutes) {
    if (view?.rule?.('prologueStart') !== true || typeof view.query !== 'function') return null;
    const query = (name, args) => view.query(name, args);
    const start = packCalendarOf(query)?.start;
    const config = ask(query, 'director.calendar', {});
    if (!start || !config) return null;
    let at = null;
    try { at = startMinutes(makeCalendar(config), start); } catch { at = null; }
    if (at === null) return null;
    const day = Math.floor(at / DAY);
    return Math.floor(minutes / DAY) < day ? day : null;
}

// NPC State's hosted "grown since last seen" line: when the reply the story stands on moved the clock by the While away recap's jump or more, the
// next reply is told who grew into another life stage. People and dates are the store's as of that reply and the one before, never the runtime's
// dossiers (they may still hold what a reply being swiped did), so a swipe repeats the line, and the reply after it (no jump of its own) has none.
import { getActiveCalendarConfig, storyClockDate } from '../../calendar/calendar.js';
import { normalizeNpcBirthday } from '../../birthday/birthday.js';
import { namesakes } from '../../meters/npc-meters-parts/namesakes.js';
import { grownSinceLine } from '../../away/grown-since.js';

/** `{ grownSinceNote() }`; `headIndex()`: the reply the next generation stands on (./away.js). */
export function createGrownHosted({ headIndex, adapterMeters }) {
    // The line for the next reply, or ''.
    function grownSinceNote() {
        const jump = adapterMeters()?.timeJump?.(headIndex()) ?? null;
        if (!jump) return '';
        const calendar = getActiveCalendarConfig();
        const date = minutes => storyClockDate({ minutes, calendar: jump.calendar }, calendar);
        const [from, to] = [date(jump.from), date(jump.to)];
        // (a dossier stored with an age and no year gets one as of before the jump, as a load does; without both dates only {{user}} is told)
        const people = from && to ? jump.people.map(npc => normalizeNpcBirthday(npc, calendar, from)) : [];
        const shared = namesakes(people);
        return grownSinceLine(people, { from, to, calendar, nameOf: npc => shared.shown(npc.id) ?? npc.name, you: jump.you });
    }
    return { grownSinceNote };
}

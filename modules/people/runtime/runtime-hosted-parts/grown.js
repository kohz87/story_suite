// NPC State's hosted "grown since last seen" line: when the reply the story stands on moved the clock by the While away recap's jump or more, the
// next reply is told who grew into another life stage. Read from the state as of that reply and the one before, so a swipe of the next reply
// repeats the line, and the reply after it (no jump of its own) has none.
import { getActiveCalendarConfig, storyClockDate } from '../../calendar/calendar.js';
import { namesakes } from '../../meters/npc-meters-parts/namesakes.js';
import { grownSinceLine } from '../../away/grown-since.js';

/** `{ grownSinceNote(state) }`; `headIndex()`: the reply the next generation stands on (./away.js). */
export function createGrownHosted({ headIndex, adapterMeters }) {
    // The line for the next reply, or ''.
    function grownSinceNote(state) {
        const adapter = adapterMeters();
        const jump = adapter?.timeJump?.(headIndex()) ?? null;
        if (!jump || jump.to - jump.from < jump.minimum) return '';
        const calendar = getActiveCalendarConfig();
        const date = minutes => storyClockDate({ minutes, calendar: jump.calendar }, calendar);
        const known = new Set(jump.knownIds);
        const shared = namesakes(state?.npcs || []);
        return grownSinceLine((state?.npcs || []).filter(npc => known.has(npc?.id)), { from: date(jump.from), to: date(jump.to), calendar, nameOf: npc => shared.shown(npc.id) ?? npc.name });
    }
    return { grownSinceNote };
}

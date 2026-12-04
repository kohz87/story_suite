// The twin birthday pass on one reply's own people, dated by that reply alone: on the story's records (a reply's step) and on the view NPC State is
// about to write for a reply. Only a reply with the `twinBirthdays` rule mark gets here (or is let through).
import { getActiveCalendarConfig, storyClockDate, withStoryDateMemo } from '../calendar/calendar.js';
import { replyClock } from '../dossier/cast-dossier-parts/age-dates.js';
import { twinBirthdays } from './share.js';
import { readRecord } from '../../../core/persist.js';

export const TWIN_MARK = 'twinBirthdays';

// → `{ [id]: birth fields }` for `people` ({ order, npcs }) at the story clock `clock` ({ minutes, calendar } or null).
function changesAt(people, clock) {
    const records = (people?.order ?? []).map(id => people.npcs?.[id]).filter(Boolean);
    return withStoryDateMemo(() => {
        const config = getActiveCalendarConfig();
        return twinBirthdays(records, { today: storyClockDate(clock, config), config });
    }, clock);
}

/** The rule marks the story recorded on a chat message; none: []. */
export const replyMarks = message => (message ? readRecord(message)?.rules ?? [] : []);

/** The changes a reply's own queries date (`ask(name, args)`). */
export const replyTwinChanges = (people, ask) => changesAt(people, replyClock(ask));

/** Puts the changes on `view.npcs` (the view about to be written for a reply with the marks `rules`, at `clock`). → the changes, `{}` without the mark. */
export function shareTwinsInView(view, rules, clock) {
    if (!Array.isArray(rules) || !rules.includes(TWIN_MARK)) return {};
    const changes = changesAt(view, clock);
    for (const [id, fields] of Object.entries(changes)) view.npcs[id] = { ...view.npcs[id], ...JSON.parse(JSON.stringify(fields)) };
    return changes;
}

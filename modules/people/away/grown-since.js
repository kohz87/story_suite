// The "grown since last seen" line (pure): after a time jump, who the party knows crossed a life stage while it passed, told to the narrator once.
// Human pace only: a slow-ageing people is left out, as is anyone with no birth year (a rough one from their looks counts, as their calendar age).
import { deriveAgeFromBirthDate } from '../calendar/calendar.js';
import { slowAgeingPeople } from '../birthday/birthday.js';

const MAX = 6;
// Each stage from its first age.
const STAGES = [[60, 'an elder'], [18, 'an adult'], [16, 'a teen'], [13, 'a young teen'], [0, 'a child']];
const stageOf = age => STAGES.find(([from]) => age >= from)[1];
const count = value => (Number.isFinite(value) ? value : 0);
// Nearest and most known first: here now, then followed, then seen most often, then seen last.
const nearer = (a, b) => Number(b.present === true) - Number(a.present === true) || Number(b.followed === true) - Number(a.followed === true)
    || count(b.seenCount) - count(a.seenCount) || count(b.lastSeenTurn) - count(a.lastSeenTurn) || String(a.name).localeCompare(String(b.name));

/**
 * The line for the jump from the date `from` to the date `to` on `calendar`, or '' when nobody crossed a stage. `npcs`: the dossiers the party
 * knew before the jump; `nameOf(npc)`: the name shown. An age the reader locked by hand is theirs, so that person is left out.
 */
export function grownSinceLine(npcs, { from, to, calendar, nameOf = npc => npc.name } = {}) {
    if (!from || !to) return '';
    const grown = [];
    for (const npc of [...(npcs || [])].filter(Boolean).sort(nearer)) {
        if (!npc.name || npc.archived || npc.lifeState === 'deceased' || slowAgeingPeople(npc.species) || (npc.manualProfileFields || []).includes('age')) continue;
        const was = deriveAgeFromBirthDate(npc.birthDate, from, calendar);
        const now = deriveAgeFromBirthDate(npc.birthDate, to, calendar);
        if (was === null || now === null || now <= was || stageOf(now) === stageOf(was)) continue;
        const about = npc.birthDateYearSource === 'apparent' ? 'about ' : '';   // (a year from a look alone is an estimate)
        grown.push(`${nameOf(npc)}, ${about}${now} (was ${about}${was}), now ${stageOf(now)}`);
        if (grown.length === MAX) break;
    }
    return grown.length ? `GROWN SINCE LAST SEEN: ${grown.join('; ')}. When they appear, describe them as they look now; who they are stays the same.` : '';
}

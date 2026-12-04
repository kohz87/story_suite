// The "grown since last seen" line (pure): after a time jump, who crossed a life stage while it passed ({{user}}, then people the party knows), told to the narrator once.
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

// Whether going from age `was` to age `now` reached another stage (never without both ages).
const crossed = (was, now) => Number.isInteger(was) && Number.isInteger(now) && now > was && stageOf(now) !== stageOf(was);
const told = (name, was, now, about = '') => `${name}, ${about}${now} (was ${about}${was}), now ${stageOf(now)}`;

/**
 * The line for the jump from the date `from` to the date `to` on `calendar`, or '' when nobody crossed a stage. `npcs`: the dossiers the party
 * knew before the jump; `nameOf(npc)`: the name shown. An age the reader locked by hand is theirs, so that person is left out.
 * `you`: {{user}}'s own ages `{ was, now }` across the same jump, told first and counted in the six; it needs no `from` or `to`, the dossiers do.
 */
export function grownSinceLine(npcs, { from, to, calendar, nameOf = npc => npc.name, you = null } = {}) {
    const grown = crossed(you?.was, you?.now) ? [told('You', you.was, you.now)] : [];
    for (const npc of from && to ? [...(npcs || [])].filter(Boolean).sort(nearer) : []) {
        if (!npc.name || npc.archived || npc.lifeState === 'deceased' || slowAgeingPeople(npc.species) || (npc.manualProfileFields || []).includes('age')) continue;
        const was = deriveAgeFromBirthDate(npc.birthDate, from, calendar);
        const now = deriveAgeFromBirthDate(npc.birthDate, to, calendar);
        if (!crossed(was, now)) continue;
        const about = npc.birthDateYearSource === 'apparent' ? 'about ' : '';   // (a year from a look alone is an estimate)
        if (grown.length === MAX) break;
        grown.push(told(nameOf(npc), was, now, about));
    }
    return grown.length ? `GROWN SINCE LAST SEEN: ${grown.join('; ')}. When they appear, describe them as they look now; who they are stays the same.` : '';
}

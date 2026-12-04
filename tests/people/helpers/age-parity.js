// One old reply (written without the `ageAnchor` mark) and its Re-read, on several calendars, as whole dossier records. The same steps made
// ../fixtures/age-parity-0.1.8.json on the 0.1.8 tree (commit b3bbe9df4, with this file and ./ersveil-lines.js copied into an export of it).
import assert from 'node:assert/strict';
import { ersveilLines } from './ersveil-lines.js';
import { setActiveCalendarConfig, setStoryClockSource } from '../../../modules/people/calendar/calendar.js';

const noDate = world => { delete world.content.start.date; };
// NPC State's own calendar, whose months are not the game's, with a date set by hand: no story clock fits it, so that date stands.
const OWN = { era: 'AR', months: Array.from({ length: 12 }, (_, at) => ({ name: `Moon${at + 1}`, days: 30 })), currentYear: 702, currentMonth: 'Moon4', currentDay: 9 };
export const PARITY_CALENDARS = Object.freeze({
    'the Ersveil game (no leap years)': {},
    'the built-in Gregorian game (leap years)': { game: false },
    'a Gregorian calendar the reader chose': { director: { 'tracker.calendar.preset': 'gregorian' } },
    'NPC State\'s own calendar and a date set by hand': { own: OWN },
    'a clock with a time and no date yet': { game: false, world: noDate, opening: ['~ time 08:00 am'] },
});
const MEET = ['+ present Torka', '+ npc Marta | clerk | a braid', '~ npc Marta | age: 12'];

/** → `{ stored, reread }`: Torka's and Marta's records as the reply stored them, and after its Re-read (`moved`: the head's clock is in 614 by then). */
export async function ageParity(name, moved) {
    const { opening = [], own = null, ...options } = PARITY_CALENDARS[name];
    const s = await ersveilLines(options);
    setActiveCalendarConfig(own);
    // As runtime-hosted.js hands the adapter's clock to the calendar (0.1.8's adapter takes no options).
    setStoryClockSource(asked => s.adapter.storyClock(asked));
    // An older reply: every rule mark it would get except `ageAnchor`.
    const { setRuleMarks } = s.host.store;
    // (`names` is changed in place: the live capture goes on to read the same list, core/turn/capture-each.js)
    const older = () => {
        s.host.store.setRuleMarks = (index, names) => {
            if (names.includes('ageAnchor')) names.splice(names.indexOf('ageAnchor'), 1);
            return setRuleMarks(index, names);
        };
    };
    const records = () => structuredClone(['Torka', 'Marta'].map(who => s.person(who)));
    try {
        older();
        await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village', ...opening]);
        const at = await s.say('Torka and Marta.', MEET);
        const stored = records();
        await s.say('On.', []);
        if (moved) {
            const out = await s.host.sdk.command('director.clock', { year: 614, month: 11, day: 1, minutes: 420 });
            assert.equal(out.ok, true, JSON.stringify(out));
        }
        await new Promise(resolve => setTimeout(resolve, 5));   // (the adapter's one-turn clock memo)
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        return JSON.parse(JSON.stringify({ stored, reread: records() }));
    } finally {
        setStoryClockSource(null);
        setActiveCalendarConfig(null);
        s.close();
    }
}

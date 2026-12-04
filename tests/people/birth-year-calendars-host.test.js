// The birth year across calendars, on a real store with the runtime's clock source installed: the world's start after a game switch on a calendar of
// any month count, an older reply read with the calendar it had, and a named birthday on a day the story calendar lacks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { setActiveCalendarConfig, setStoryClockSource, storyClockDate } from '../../modules/people/calendar/calendar.js';
import { storyBirthday } from '../../modules/people/birthday/birthday.js';
import { mergeScanResult } from '../../modules/people/core/core.js';
import { replyDateOptions } from '../../modules/people/calls/reply-date.js';

const born = npc => [npc?.birthDate?.year ?? null, npc?.birthDateYearSource || ''];
const MOONS = count => Array.from({ length: count }, (_, at) => ({ name: `Moon${at + 1}`, days: 30 }));
const withMonths = months => json => {
    for (const part of ['weather', 'dataModules', 'rpg']) delete json.content[part];
    delete json.content.calendar.seasons;
    delete json.content.calendar.holidays;
    json.content.calendar.months = months;
};

async function begun(t, options) {
    t.mock.method(console, 'warn', () => {});
    const s = await ersveilLines(options);
    setStoryClockSource(asked => s.adapter.storyClock(asked));
    return { ...s, say: s.say, done() { setStoryClockSource(null); setActiveCalendarConfig(null); s.close(); } };
}

/** Installs a game whose months are `months` under the id `other-game` and selects it. */
async function selectOtherGame(s, months) {
    const other = JSON.parse(readFileSync(new URL('../../examples/packs/ersveil-game/pack.json', import.meta.url), 'utf8'));
    other.id = 'other-game';
    other.name = 'Other Game';
    withMonths(months)(other);
    const installed = await s.host.packs.packs.install(JSON.stringify(other), { origin: 'other.json' });
    assert.equal(installed.ok, true, JSON.stringify(installed.errors));
    assert.notEqual(s.host.packs.packs.select('game', 'other-game'), false);
}

test('after a game switch the world\'s start is read on the chat\'s own calendar, whatever its month count', async t => {
    const s = await begun(t, { world: json => Object.assign(json.content.start.date, { month: 13, day: 30 }), game: withMonths(MOONS(13)) });
    try {
        setActiveCalendarConfig({ era: 'CY', months: MOONS(13) });
        await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
        const out = await s.host.sdk.command('director.clock', { year: 614, month: 13, day: 30, minutes: 420 });
        assert.equal(out.ok, true, JSON.stringify(out));
        await new Promise(resolve => setTimeout(resolve, 5));
        const at = await s.say('Torka.', ['+ present Torka']);
        const was = structuredClone(s.person('Torka'));
        assert.deepEqual([was.age, ...born(was)], ['23', 591, 'derived']);
        await selectOtherGame(s, MOONS(12));
        assert.equal(s.host.sdk.query('director.calendar').months.length, 13, 'the chat keeps its own calendar');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        const now = s.person('Torka');
        assert.deepEqual([now.age, ...born(now), now.birthDate], ['23', 591, 'derived', was.birthDate]);
    } finally { s.done(); }
});

test('an older reply is read with the calendar it had, after "Use the current game in this chat"', async t => {
    const s = await begun(t);
    try {
        const at = await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
        const october = s.host.sdk.query('director.calendar');
        await s.say('A reply between.', []);   // (the new frame is stored on the reply before the one that brings it)
        await selectOtherGame(s, MOONS(12));
        const asked = await s.host.sdk.command('packs.frameUse', {});
        assert.equal(asked.ok, true, JSON.stringify(asked));
        const head = await s.say('On.', []);
        assert.equal(s.host.sdk.query('director.calendar').months[0].name, 'Moon1', 'the chat now runs on the other calendar');
        assert.deepEqual(s.adapter.storyClockAt(at).calendar.months.map(month => month.name), october.months.map(month => month.name));
        assert.equal(storyClockDate(s.adapter.storyClockAt(at), null)?.year, 611);
        const merged = mergeScanResult({ npcs: [], candidates: [], turn: 0 }, { npcs: [{ name: 'Nasai', present: true, role: 'hunter', age: '12' }] },
            { turn: 1, maxNpcs: 20, archiveAfter: 50, ...replyDateOptions(s.adapter, at, head) });
        assert.deepEqual(born(merged.state.npcs[0]), [599, 'derived']);
    } finally { s.done(); }
});

test('a named birthday on a day the story calendar lacks is refused with a Problem', async t => {
    const s = await begun(t);
    try {
        await s.say('Marta.', ['+ npc Marta | clerk | a braid', '~ npc Marta | age: 12']);
        const was = structuredClone(s.person('Marta'));
        await s.say('When?', ['~ npc Marta | birthday: February 29, 612']);
        const now = s.person('Marta');
        assert.deepEqual([now.birthDate, now.birthDateSource, now.birthday], [was.birthDate, was.birthDateSource, undefined]);
        assert.match(JSON.stringify(s.people()?.bonds?.problems ?? []), /birthday: \\"February 29, 612\\"[^"]*not used/);
    } finally { s.done(); }
});

test('a leap day is a day only where the story calendar has it: with leap years, and in a leap year when a year is given', () => {
    const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const calendar = leapYears => ({ era: 'CY', months: names.map((name, at) => ({ name, days: days[at] })), leapYears });
    const read = (text, leapYears) => storyBirthday(text, calendar(leapYears))?.day ?? null;
    for (const text of ['February 29', '29th of February', 'February 29, 612']) {
        assert.deepEqual([read(text, false), read(text, true)], [null, 29], text);
    }
    assert.deepEqual([read('February 29, 611', true), read('February 28, 611', false), read('April 31', true)], [null, 28, null]);
});

// The birth year on a real store with the runtime's own clock source installed, as the running extension has it: a marked reply's Re-read takes no year
// or calendar age from the head's clock (an unmarked one dates as 0.1.8 did, age-parity.test.js), the world's start follows the chat's pinned calendar, a time-only clock anchors nothing, and the `~ npc` lines
// that state an age or a birthday.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { readRecord } from '../../core/persist.js';
import { setStoryClockSource, storyClockDate } from '../../modules/people/calendar/calendar.js';
import { normalizeNpcBirthday } from '../../modules/people/birthday/birthday.js';

const stored = (s, name) => JSON.stringify(s.person(name));
const born = npc => [npc?.birthDate?.year ?? null, npc?.birthDateYearSource || ''];
const day = npc => [npc?.birthDate?.month, npc?.birthDate?.day];
const MEET = ['+ present Torka', '+ npc Marta | clerk | a braid', '~ npc Marta | age: 12'];
const problems = s => JSON.stringify(s.people()?.bonds?.problems ?? []);

/** A chat whose NPC State has the runtime's clock source (the head's clock, read through the real adapter). */
async function begun(options) {
    const s = await ersveilLines(options);
    setStoryClockSource(() => s.adapter.storyClock());
    await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
    return { ...s, say: s.say, done() { setStoryClockSource(null); s.close(); } };
}
const clockOn = async (s, year) => {
    const out = await s.host.sdk.command('director.clock', { year, month: 11, day: 1, minutes: 420 });
    assert.equal(out.ok, true, JSON.stringify(out));
    await new Promise(resolve => setTimeout(resolve, 5));   // (the adapter's one-turn clock memo)
};
const quiet = t => t.mock.method(console, 'warn', () => {});

test('Re-read of a reply without the mark, on a calendar 0.1.8 had no date for, leaves each record as it was', async t => {
    quiet(t);
    const s = await begun();
    try {
        // As 0.1.8 stored it: no mark, and no date for this game's calendar.
        const { setRuleMarks } = s.host.store;
        s.host.store.setRuleMarks = () => { throw new Error('an older reply'); };
        setStoryClockSource(null);
        const at = await s.say('Torka and Marta.', MEET);
        s.host.store.setRuleMarks = setRuleMarks;
        setStoryClockSource(() => s.adapter.storyClock());
        assert.equal(readRecord(s.host.ctx.chat[at]).rules?.includes('ageAnchor') ?? false, false);
        const was = [stored(s, 'Torka'), stored(s, 'Marta')];
        await s.say('On.', []);
        await clockOn(s, 614);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([stored(s, 'Torka'), stored(s, 'Marta')], was);
    } finally { s.done(); }
});

test('Re-read of a marked reply keeps its historical calendar age', async t => {
    quiet(t);
    const s = await begun();
    try {
        const at = await s.say('Torka and Marta.', MEET);
        const was = ['Torka', 'Marta'].map(name => [s.person(name).calendarAge, ...born(s.person(name))]);
        assert.deepEqual(was, [[20, 591, 'derived'], [12, 599, 'derived']]);
        await s.say('On.', []);
        await clockOn(s, 614);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual(['Torka', 'Marta'].map(name => [s.person(name).calendarAge, ...born(s.person(name))]), was);
    } finally { s.done(); }
});

test('a pack age is counted from the world\'s start on the chat\'s own calendar, even after another game is selected', async t => {
    quiet(t);
    const s = await begun();
    try {
        await clockOn(s, 614);
        const at = await s.say('Torka.', ['+ present Torka']);
        assert.deepEqual([s.person('Torka').age, ...born(s.person('Torka'))], ['23', 591, 'derived']);
        const other = JSON.parse(readFileSync(new URL('../../examples/packs/ersveil-game/pack.json', import.meta.url), 'utf8'));
        other.id = 'other-game';
        other.name = 'Other Game';
        delete other.content.calendar.seasons;
        delete other.content.weather;
        delete other.content.dataModules;
        delete other.content.rpg;
        other.content.calendar.months = other.content.calendar.months.map((month, index) => ({ ...month, name: `Moon${index + 1}` }));
        const installed = await s.host.packs.packs.install(JSON.stringify(other), { origin: 'other.json' });
        assert.equal(installed.ok, true, JSON.stringify(installed.errors));
        assert.equal(s.host.packs.packs.select('game', 'other-game') !== false, true);
        assert.equal(s.host.sdk.query('packs.calendar').pack, 'other-game');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([s.person('Torka').age, ...born(s.person('Torka'))], ['23', 591, 'derived']);
    } finally { s.done(); }
});

test('a time-only clock (no date yet) anchors no birth year, and the runtime gets no date from it', async t => {
    quiet(t);
    const s = await ersveilLines({ world: json => { delete json.content.start.date; } });
    setStoryClockSource(() => s.adapter.storyClock());
    try {
        await s.say('Morning.', ['~ time 08:00 am']);
        assert.equal(s.host.sdk.query('director.time').fromDefault, true);
        await s.say('Marta.', ['+ npc Marta | clerk | a braid', '~ npc Marta | age: 12']);
        assert.deepEqual([s.person('Marta').age, ...born(s.person('Marta'))], ['12', null, '']);
        assert.equal(s.adapter.storyClock(), null);
    } finally { setStoryClockSource(null); s.close(); }
});

test('a stated age on a marked `~ npc` line replaces a derived year', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Marta.', ['+ npc Marta | clerk | a braid', '~ npc Marta | age: 12']);
        assert.deepEqual(born(s.person('Marta')), [599, 'derived']);
        await s.say('No, older.', ['~ npc Marta | age: 17']);
        assert.deepEqual([s.person('Marta').age, s.person('Marta').calendarAge, ...born(s.person('Marta'))], ['17', 17, 594, 'derived']);
        const live = stored(s, 'Marta');
        s.host.store.rebuild();
        assert.equal(stored(s, 'Marta'), live);
    } finally { s.done(); }
});

test('a `~ npc` birthday with a month name is read on the story calendar; one it cannot read is a Problem and is not kept', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Torka and Marta.', MEET);
        await s.say('Birthdays.', ['~ npc Torka | birthday: March 12', '~ npc Marta | birthday: 12th of March']);
        for (const name of ['Torka', 'Marta']) {
            assert.deepEqual([...day(s.person(name)), s.person(name).birthDateSource, s.person(name).birthday], ['03', 12, 'established', undefined], name);
        }
        await s.say('Tamsin.', ['+ npc Tamsin | baker | flour', '~ npc Tamsin | age: 30']);
        const was = [day(s.person('Tamsin')), s.person('Tamsin').birthDateSource];
        await s.say('When?', ['~ npc Tamsin | birthday: Thaw 3']);
        assert.deepEqual([day(s.person('Tamsin')), s.person('Tamsin').birthDateSource, s.person('Tamsin').birthday], [...was, undefined]);
        assert.match(problems(s), /birthday: \\"Thaw 3\\"[^"]*not used/);
    } finally { s.done(); }
});

test('a pack person with no pack birthday keeps their own made-up month and day; only the year is counted', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Torka.', ['+ present Torka']);
        const torka = s.person('Torka');
        const own = normalizeNpcBirthday({ id: torka.id, name: torka.name }, undefined, null).birthDate;
        assert.deepEqual([...day(torka), torka.birthDateSource, torka.birthDateYearSource], [own.month, own.day, 'generated', 'derived']);
        const start = storyClockDate({ minutes: s.host.sdk.query('director.time').minutes, calendar: s.host.sdk.query('director.calendar') }, null);
        assert.equal(normalizeNpcBirthday(torka, undefined, start).calendarAge, 20);
    } finally { s.done(); }
});

test('the date at an older reply is that reply\'s, not the head\'s', async t => {
    quiet(t);
    const s = await begun();
    try {
        const at = await s.say('Then.', []);
        await s.say('On.', []);
        await clockOn(s, 614);
        const calendar = s.host.sdk.query('director.calendar');
        assert.equal(storyClockDate(s.adapter.storyClockAt(at), null).year, 611);
        assert.equal(storyClockDate({ minutes: s.host.sdk.query('director.time').minutes, calendar }, null).year, 614);
    } finally { s.done(); }
});

// The age review's rules without a host: a birthday told without a year keeps the age they are now, a scan of an older reply counts from that
// reply's date, a numbered pack birthday, which `~ npc age:` lines are taken, and the grown line for a person whose year comes from a look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, normalizeNpcRecord, mergeScanResult } from '../../modules/people/core/core.js';
import { anchorRecordedAge, normalizeNpcBirthday } from '../../modules/people/birthday/birthday.js';
import { setActiveCalendarConfig, setStoryClockSource } from '../../modules/people/calendar/calendar.js';
import { applyCastEntry } from '../../modules/people/dossier/cast-dossier.js';
import { anchorLineAge } from '../../modules/people/domain/age-anchor.js';
import { factFields } from '../../modules/people/meters/npc-lines-parts/facts.js';
import { grownSinceLine } from '../../modules/people/away/grown-since.js';
import { runtimeSource } from './helpers/runtime-source.js';
import { person } from './cast-dossier.helpers.js';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GAME = { era: 'CY', months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, at) => ({ name: NAMES[at], days })), leapYears: false };
const before = month => GAME.months.slice(0, month - 1).reduce((sum, item) => sum + item.days, 0);
const minutes = (year, month, day) => (year * 365 + before(month) + day - 1) * 1440;
const at = (year, month, day) => ({ era: '', year, month: String(month).padStart(2, '0'), day });
const clock = (year, month, day) => ({ minutes: minutes(year, month, day), calendar: GAME });
const clockAt = (...date) => setStoryClockSource(() => clock(...date));
const ask = date => name => ({ 'director.calendar': GAME, 'director.time': { minutes: minutes(...date) } })[name];
const birthOf = npc => [npc.birthDate.year, npc.birthDate.month, npc.birthDate.day, npc.birthDateYearSource];

test.afterEach(() => { setStoryClockSource(null); setActiveCalendarConfig(null); });

test('a birthday told without a year keeps the age they are now, not the age first stored', () => {
    const record = anchorRecordedAge({ ...createNpcRecord('Marta', []), age: '12' }, undefined, at(611, 10, 1));
    assert.equal(normalizeNpcBirthday(record, undefined, at(614, 11, 1)).calendarAge, 15);
    clockAt(614, 11, 1);
    const told = { ...record, birthday: '04-05' };
    anchorLineAge(told, ['birthday'], ask([614, 11, 1]));
    assert.deepEqual([...birthOf(told), told.calendarAge], [599, '04', 5, 'derived', 15]);
});

test('a birthday told without a year keeps a rough year rough', () => {
    const rough = anchorRecordedAge({ ...createNpcRecord('Marta', []), apparentAge: '~34' }, undefined, at(611, 10, 1));
    const told = { ...rough, birthday: '04-05' };
    anchorLineAge(told, ['birthday'], ask([614, 11, 1]));
    assert.deepEqual([...birthOf(told), told.calendarAge, told.age], [577, '04', 5, 'apparent', 37, '']);
});

test('which `~ npc age:` lines a marked reply takes', () => {
    const taken = (held, age = '17', aged = true) => factFields({ age }, held, true, aged).set.age === age;
    assert.equal(taken({ age: '12', birthDateYearSource: 'derived' }), true);
    assert.equal(taken({ age: '', apparentAge: '~34', birthDateYearSource: 'apparent' }), true);
    assert.equal(taken({ age: '', apparentAge: 'in her thirties' }), true, 'a look is not a stated age');
    assert.equal(taken({ age: '12', birthDateYearSource: 'established' }), false);
    assert.equal(taken({ age: '', apparentAge: '~34', birthDateYearSource: 'established' }), false, 'beside a stated birth date the old rule stands');
    assert.equal(taken({ age: '12' }), false, 'an age with no year');
    assert.equal(taken({ age: '12', birthDateYearSource: 'derived' }, 'late teens'), false, 'words do not replace a counted age');
    assert.equal(taken({ age: '12', birthDateYearSource: 'derived' }, '17', false), false, 'a reply without the mark');
});

test('a stated age over a rough year counts from the day it is stated; with a birthday in the same line, the new age sets the year', () => {
    const rough = anchorRecordedAge({ ...createNpcRecord('Marta', []), apparentAge: '~34' }, undefined, at(611, 10, 1));
    const stated = { ...rough, age: '29' };
    anchorLineAge(stated, ['age'], ask([616, 11, 3]));
    assert.deepEqual([...birthOf(stated), stated.calendarAge], [587, '11', 3, 'derived', 29]);
    const old = anchorRecordedAge({ ...createNpcRecord('Marta', []), age: '12' }, undefined, at(611, 10, 1));
    const both = { ...old, age: '20', birthday: '04-05' };
    anchorLineAge(both, ['age', 'birthday'], ask([614, 11, 1]));
    assert.deepEqual([...birthOf(both), both.calendarAge], [594, '04', 5, 'derived', 20]);
});

test('a scan of an older reply counts from that reply\'s date, not the head\'s, and does not turn a later age back', () => {
    clockAt(614, 11, 1);
    const options = { turn: 1, maxNpcs: 20, archiveAfter: 50, storyClock: clock(611, 10, 1) };
    const fresh = mergeScanResult({ npcs: [], candidates: [], turn: 0 }, { npcs: [{ name: 'Nasai', present: true, age: '12', role: 'a hunter' }] }, options).state.npcs[0];
    assert.deepEqual(birthOf(fresh), [599, '10', 1, 'derived']);
    const known = normalizeNpcRecord({ ...fresh, age: '15' });
    const past = mergeScanResult({ npcs: [known], candidates: [], turn: 1 }, { npcs: [{ name: 'Nasai', present: true, mood: 'calm' }] }, { ...options, pastRead: true }).state.npcs[0];
    assert.deepEqual([past.age, past.birthDate.year], ['15', 599]);
});

test('both scan paths pass the target reply\'s date to the merge', () => {
    const source = runtimeSource();
    assert.equal(source.match(/\.\.\.replyDateOptions\(adapterMeters\(\), targetMessageId, latestMessageId\(true\)\),/g)?.length, 2);
});

const entry = extra => person({ entry: { ...person().entry, aliases: [], stages: [], meters: { values: {} }, secrets: [], ...extra } });
const dates = { worldStart: at(611, 10, 1), today: at(611, 10, 1) };

test('a pack person with no pack birthday keeps their generated month and day', () => {
    const base = createNpcRecord('Fenna', []);
    const own = normalizeNpcBirthday(base).birthDate;
    for (const extra of [{ age: '18', birthday: '' }, { age: '', apparentAge: 'in her thirties', species: 'human', birthday: '' }]) {
        const made = applyCastEntry(base, entry(extra), { ageDates: dates });
        assert.deepEqual([made.birthDate.month, made.birthDate.day, made.birthDateSource], [own.month, own.day, 'generated']);
        assert.ok(Number.isInteger(made.birthDate.year));
    }
});

test('a numbered pack birthday with a year is the calendar\'s month of that number', () => {
    setActiveCalendarConfig({ era: '', months: [{ name: 'Frostfall', days: 30 }, { name: 'Sunwane', days: 30 }] });
    const made = applyCastEntry(createNpcRecord('Fenna', []), entry({ age: '', birthday: '2 7, 790' }), { ageDates: { worldStart: null, today: null } });
    assert.deepEqual([made.birthDate?.month, made.birthDate?.day, made.birthDate?.year, made.birthDateSource], ['Sunwane', 7, 790, 'established']);
    const old = applyCastEntry(createNpcRecord('Fenna', []), entry({ age: '', birthday: '2 7, 790' }));
    assert.equal(old.birthDate, undefined, 'a reply without the mark reads it as before');
});

test('the grown line says "about" for a person whose year comes only from a look', () => {
    const mirel = { ...createNpcRecord('Mirel', []), birthDate: { era: '', year: 591, month: '01', day: 1 }, birthDateSource: 'generated', birthDateYearSource: 'apparent' };
    const day600 = year => ({ era: '', year, month: '06', day: 1 });
    assert.equal(grownSinceLine([mirel], { from: day600(600), to: day600(605), calendar: null }),
        'GROWN SINCE LAST SEEN: Mirel, about 14 (was about 9), now a young teen. When they appear, describe them as they look now; who they are stays the same.');
});

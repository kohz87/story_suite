// NPC State keeps a derived birth year from the first known age, so the age moves with the story clock; a pack age counts from the world's start; an
// apparent age alone gives a rough year for human-pace peoples only. Every anchor uses the date of the write, so a rebuild stores the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, normalizeNpcRecord, mergeScanResult } from '../../modules/people/core/core.js';
import { anchorRecordedAge, effectiveChronologicalAge, normalizeNpcBirthday, slowAgeingPeople } from '../../modules/people/birthday/birthday.js';
import { calendarNpcProjection } from '../../modules/people/core/core-birthday.js';
import { setActiveCalendarConfig, setStoryClockSource, storyStartDate } from '../../modules/people/calendar/calendar.js';
import { applyCastEntry } from '../../modules/people/dossier/cast-dossier.js';
import { castAgeDates } from '../../modules/people/dossier/cast-dossier-parts/age-dates.js';
import { anchorLineAge } from '../../modules/people/domain/age-anchor.js';
import { factFields } from '../../modules/people/meters/npc-lines-parts/facts.js';
import { person } from './cast-dossier.helpers.js';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// A game pack's calendar: Gregorian months, no leap years (the Ersveil game's).
const GAME = { era: 'CY', months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, at) => ({ name: NAMES[at], days })), leapYears: false };
const before = month => GAME.months.slice(0, month - 1).reduce((sum, item) => sum + item.days, 0);
const minutes = (year, month, day) => (year * 365 + before(month) + day - 1) * 1440;
const at = (year, month, day) => ({ era: '', year, month: String(month).padStart(2, '0'), day });
const clockAt = (year, month, day) => setStoryClockSource(() => ({ minutes: minutes(year, month, day), calendar: GAME }));
const record = extra => ({ ...createNpcRecord('Nasai', []), ...extra });
const empty = () => ({ npcs: [], candidates: [], turn: 0 });
const birthOf = npc => [npc.birthDate.year, npc.birthDate.month, npc.birthDate.day, npc.birthDateYearSource];

test.afterEach(() => { setStoryClockSource(null); setActiveCalendarConfig(null); });

test('a known birthday with no year gets one from the first exact age, and the age then moves with the clock', () => {
    clockAt(611, 10, 1);
    const kept = normalizeNpcRecord(record({ age: '18', birthDate: { era: '', year: null, month: '04', day: 5 }, birthDateSource: 'established' }));
    assert.deepEqual(birthOf(kept), [593, '04', 5, 'derived']);
    assert.equal(kept.calendarAge, 18);
    clockAt(614, 11, 1);
    const later = normalizeNpcRecord(kept);
    assert.deepEqual(birthOf(later), [593, '04', 5, 'derived'], 'a later read re-derives nothing');
    assert.equal(effectiveChronologicalAge(later), '21');
});

test('with only a made-up birthday, the years count from the day the age was recorded', () => {
    const made = anchorRecordedAge(record({ age: '18' }), undefined, at(611, 10, 1));
    assert.deepEqual([...birthOf(made), made.birthDateSource], [593, '10', 1, 'derived', 'generated']);
    assert.equal(normalizeNpcBirthday(made, undefined, at(612, 9, 30)).calendarAge, 18);
    assert.equal(normalizeNpcBirthday(made, undefined, at(612, 10, 1)).calendarAge, 19);
});

function scan(state, row, date) {
    clockAt(...date);
    return mergeScanResult(state, { npcs: [{ name: 'Nasai', present: true, ...row }] }, { turn: (state.turn ?? 0) + 1, maxNpcs: 20, archiveAfter: 50 }).state;
}

test('through scans: the same age repeated follows the calendar; a new age or a stated birth date wins and re-anchors; a rebuild is the same', () => {
    const steps = [[{ age: '18', role: 'a hunter' }, [611, 10, 1]]];
    const run = list => list.reduce((state, [row, date]) => scan(state, row, date), empty());
    const first = run(steps).npcs[0];
    assert.deepEqual(birthOf(first), [593, '10', 1, 'derived']);
    steps.push([{ age: '18' }, [614, 11, 1]]);
    assert.equal(run(steps).npcs[0].age, '21', 'a repeat of the stored age is not a new statement');
    steps.push([{ age: '25', ageState: 'correct', ageReason: 'Her birth record corrects the earlier age.' }, [614, 12, 1]]);
    const corrected = run(steps).npcs[0];
    assert.deepEqual([corrected.age, ...birthOf(corrected)], ['25', 589, '12', 1, 'derived']);
    steps.push([{ birthDate: { year: 588, month: '03', day: 9 }, birthDateState: 'correct' }, [615, 1, 1]]);
    const stated = run(steps).npcs[0];
    assert.deepEqual([stated.age, ...birthOf(stated)], ['26', 588, '03', 9, 'established']);
    const fields = npc => [npc.age, npc.birthDate, npc.birthDateYearSource];
    assert.deepEqual(fields(run(steps).npcs[0]), fields(stated), 'rebuild == live');
});

test('a pack age is as of the world\'s start, not the meeting', () => {
    const asked = { 'director.calendar': GAME, 'director.time': { minutes: minutes(614, 11, 1) }, 'packs.calendar': { pack: 'game', months: GAME.months, start: { year: 611, month: 'October', day: 1 } } };
    const dates = castAgeDates(name => asked[name]);
    assert.deepEqual(dates, { worldStart: at(611, 10, 1), today: at(614, 11, 1), calendar: GAME });
    const made = (entry, ageDates = dates) => applyCastEntry(createNpcRecord('Fenna', []), person({ entry: { ...person().entry, aliases: [], stages: [], meters: { values: {} }, secrets: [], ...entry } }), { ageDates });
    const fenna = made({ age: '18' });
    const own = normalizeNpcBirthday(createNpcRecord('Fenna', [])).birthDate;   // (their made-up month and day stand)
    assert.deepEqual([fenna.age, ...birthOf(fenna)], ['21', 593, own.month, own.day, 'derived']);
    const born = made({ age: '18', birthday: '04 5' }, { worldStart: at(611, 10, 1), today: at(611, 10, 2) });
    assert.equal(born.age, '18');
    const early = made({ age: '18' }, { worldStart: at(611, 10, 1), today: at(500, 1, 1) });
    assert.deepEqual([early.age, early.birthDate.year], ['18', 593], 'a clock before the start (a prologue): still counted from the start; before the birth the written age is left as it is');
    const looks = made({ age: '', apparentAge: 'in her thirties', species: 'human' });
    assert.deepEqual([looks.birthDateYearSource, looks.age ?? ''], ['apparent', ''], 'only a look: a rough year from the start');
    assert.ok(looks.birthDate.year >= 571 && looks.birthDate.year <= 581, String(looks.birthDate.year));
    const clockless = made({ age: '18' }, { worldStart: null, today: null });
    assert.equal(clockless.birthDate, undefined);
    assert.equal(storyStartDate({ year: 611, month: 'Frostmoon', day: 1 }, GAME, null), null);
});

test('an apparent age alone gives a rough year, never told as an age or a birth year, and only for human-pace peoples', () => {
    const rough = anchorRecordedAge(record({ apparentAge: '~34' }), undefined, at(611, 10, 1));
    assert.deepEqual(birthOf(rough), [577, '10', 1, 'apparent']);
    assert.deepEqual([rough.age, rough.apparentAge, rough.birthDateDisplay.includes('577')], ['', '~34', false]);
    const later = normalizeNpcBirthday(rough, undefined, at(616, 11, 1));
    assert.equal(later.calendarAge, 39);
    assert.equal(effectiveChronologicalAge(later, undefined, at(616, 11, 1)), '');
    const told = calendarNpcProjection(later, at(616, 11, 1));
    assert.deepEqual([told.age, told.birthDate.year, told.apparentAge], ['', null, '~34']);
    const stated = normalizeNpcBirthday({ ...later, age: '29' }, undefined, at(616, 11, 1));
    assert.deepEqual(birthOf(stated), [587, '10', 1, 'derived'], 'a read keeps the day');
    for (const species of ['wood elf', 'half-elf', 'Dwarven', 'dwelf (dwarf-elf crossblood)', 'spiritfolk', 'fairy']) {
        assert.equal(slowAgeingPeople(species), true, species);
        assert.equal(anchorRecordedAge(record({ apparentAge: '~34', species }), undefined, at(611, 10, 1)).birthDate.year, null, species);
    }
    for (const species of ['human', 'beastfolk (cat-kin)', 'halfling', 'spirit-touched human', 'Delfin', '']) assert.equal(slowAgeingPeople(species), false, species);
    assert.equal(normalizeNpcBirthday({ ...rough, species: 'elf' }, undefined, at(611, 10, 1)).birthDate.year, null, 'a species learned later drops the rough year');
});

test('a scan gives the rough year to a person it read, from that reply\'s date', () => {
    const npc = scan(empty(), { apparentAge: 'in her thirties', role: 'a smith' }, [611, 10, 1]).npcs[0];
    assert.equal(npc.name, 'Nasai');
    assert.equal(npc.birthDateYearSource, 'apparent');
    assert.equal(npc.age, '');
    const aged = scan({ npcs: [{ ...npc, age: '' }], candidates: [], turn: 1 }, { age: '29' }, [616, 11, 3]).npcs[0];
    assert.deepEqual([aged.age, ...birthOf(aged)], ['29', 587, '11', 3, 'derived'], 'a stated age counts from the day it is stated');
});

test('a ~ npc line\'s age and birthday are anchored on that reply\'s date as written', () => {
    const asked = { 'director.calendar': GAME, 'director.time': { minutes: minutes(611, 10, 1) } };
    const write = (entry, names) => { anchorLineAge(entry, names, name => asked[name]); return entry; };
    const aged = write({ id: 'npc_a', name: 'A', age: '18' }, ['age']);
    assert.deepEqual(birthOf(aged), [593, '10', 1, 'derived']);
    assert.deepEqual(factFields({ birthday: '04-05' }, aged, true, true).problems, [], 'a made-up birthday is not one already held');
    assert.equal(factFields({ birthday: '04-05' }, aged).problems.length, 1, 'a reply without the mark keeps refusing the line');
    const born = write({ ...aged, birthday: '04-05' }, ['birthday']);
    assert.deepEqual([...birthOf(born).slice(1), born.birthDateSource, born.birthday], ['04', 5, 'derived', 'established', undefined]);
    assert.equal(born.birthDate.year, 593);
    assert.deepEqual(write({ id: 'npc_b', name: 'B', age: '18', birthday: 'Thaw 3' }, ['birthday', 'age']), { id: 'npc_b', name: 'B', age: '18', birthday: 'Thaw 3' }, 'a date it cannot read stays as written');
    const noClock = { id: 'npc_c', name: 'C', age: '18' };
    anchorLineAge(noClock, ['age'], () => null);
    assert.deepEqual(noClock, { id: 'npc_c', name: 'C', age: '18' });
});

test('reading a record never moves a made-up birthday; only the reply that first records an age counts from its own day', () => {
    const generated = { era: '', year: null, month: '04', day: 5 };
    const old = record({ id: 'npc_nasai', age: '18', birthDate: generated, birthDateSource: 'generated' });
    clockAt(611, 10, 1);
    const read = normalizeNpcRecord(old);
    assert.deepEqual([read.birthDate.month, read.birthDate.day, read.birthDateSource], ['04', 5, 'generated']);
    const rescanned = scan({ npcs: [old], candidates: [], turn: 1 }, { age: '18' }, [611, 10, 1]).npcs[0];
    assert.deepEqual([rescanned.birthDate.month, rescanned.birthDate.day], ['04', 5], 'an age already held keeps its day through a scan');
});

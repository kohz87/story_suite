// A birthday the pack's writer gave (cast entry `birthday`): the starting date of a cast dossier. The story is canon: a birthday it
// states later (scan 'establish' or 'correct') replaces it. Split from birthday-continuity.test.js (file size).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deterministicBirthday, mergeScanResult, normalizeNpcRecord, setActiveCalendarConfig, setStoryClockSource } from '../../modules/people/core/core.js';
import { applyCastEntry, normalizeEntry } from '../../modules/people/dossier/cast-dossier.js';
import { createNpcRecord } from '../../modules/people/core/core.js';
import { deriveAgeFromBirthDate } from '../../modules/people/calendar/calendar.js';

const CALENDAR = Object.freeze({
    era: 'CR',
    months: [{ name: 'Redleaf', days: 30 }, { name: 'Sunwane', days: 31 }, { name: 'Frostwane', days: 30 }],
    currentYear: 821, currentMonth: 'Redleaf', currentDay: 16,
});

test.afterEach(() => { setStoryClockSource(null); setActiveCalendarConfig(null); });

const make = (extra, options = {}) => normalizeNpcRecord(applyCastEntry(createNpcRecord('Fenna', []), {
    key: 'p:fenna', pack: 'p', id: 'fenna', met: { on: 0, where: '' },
    entry: normalizeEntry({ id: 'fenna', name: 'Fenna', about: 'a', look: 'b', start: { place: 'x', goal: 'y' }, ...extra }),
}, options));

const scan = (state, row, id) => mergeScanResult({ turn: 3, npcs: [state], candidates: [], socialGraph: { version: 1, edges: [], unresolved: [] } },
    { npcs: [{ id: state.id, name: 'Fenna', ...row }] }, { sourceMessageId: id }).state.npcs[0];

test('a pack birthday is the dossier\'s starting birthday; without one the deterministic date is the real one', () => {
    setActiveCalendarConfig(CALENDAR);
    const dated = make({ birthday: 'sunwane 27' });
    assert.deepEqual([dated.birthDate.month, dated.birthDate.day, dated.birthDate.year], ['Sunwane', 27, null]);
    assert.equal(dated.birthDateSource, 'established');     // the twins rule reads this as an established date
    assert.equal(dated.birthDateDisplay, 'Sunwane 27');
    const withYear = make({ birthday: 'Redleaf 3, 790' });
    assert.deepEqual([withYear.birthDate.month, withYear.birthDate.day, withYear.birthDate.year], ['Redleaf', 3, 790]);
    assert.equal(withYear.birthDatePrecision, 'full');
    // Not a day of the active calendar: ignored, the deterministic date stands as the real one.
    const bad = make({ birthday: 'Sunwane 40' });
    const none = make({});
    assert.deepEqual(bad.birthDate, none.birthDate);
    assert.deepEqual(none.birthDate, deterministicBirthday(none.id || none.name, CALENDAR));
    // The editor never says "generated" or "deterministic".
    assert.doesNotMatch(readFileSync(new URL('../../modules/people/runtime/runtime-editor.js', import.meta.url), 'utf8').match(/Birthday <small>[^\n]*/)[0], /generated|deterministic/i);
});

for (const state of ['establish', 'correct']) {
    test(`a birthday the story states (${state}) replaces the pack's birthday, through the scan merge`, () => {
        setActiveCalendarConfig(CALENDAR);
        const dated = make({ birthday: 'Sunwane 27' });
        const row = { birthDate: { era: 'CR', year: null, month: 'Frostwane', day: 2 }, birthDateState: state, birthDateReason: 'Said so.' };
        const told = scan(dated, row, 12);
        assert.deepEqual([told.birthDate.month, told.birthDate.day], ['Frostwane', 2]);
        assert.equal(told.birthDateSource, 'established');
        assert.equal(told.birthDateReason, 'Said so.');
        // From then on it is the story's: an ordinary 'establish' no longer moves it.
        const again = scan(told, { birthDate: { month: 'Redleaf', day: 5 }, birthDateState: 'establish' }, 13);
        assert.equal(again.birthDate.month, 'Frostwane');
    });
}

test('the story stating the same date as the pack makes it the story\'s own, and the pack mark goes', () => {
    setActiveCalendarConfig(CALENDAR);
    const told = scan(make({ birthday: 'Sunwane 27' }), { birthDate: { month: 'Sunwane', day: 27 }, birthDateState: 'establish' }, 12);
    assert.equal(told.birthDateReason, '');
    const again = scan(told, { birthDate: { month: 'Redleaf', day: 5 }, birthDateState: 'establish' }, 13);
    assert.equal(again.birthDate.month, 'Sunwane');
});

test('on the numeric calendar a pack birthday\'s month, named or numbered, is one ages are counted from; an unmarked reply keeps the name', () => {
    const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const calendar = { months: names.map((name, at) => ({ name, days: lengths[at] })), leapYears: true };
    const today = { era: '', year: 611, month: '10', day: 1 };
    const dated = (birthday, ageDates) => make({ birthday }, { ageDates }).birthDate;
    for (const birthday of ['April 5, 593', '4 5, 593']) {
        const date = dated(birthday, { worldStart: today, today, calendar });
        assert.deepEqual([date.year, date.month, date.day], [593, '04', 5], birthday);
        assert.equal(deriveAgeFromBirthDate(date, { ...today, year: 620 }, null), 27, birthday);
    }
    assert.deepEqual([dated('April 5', { worldStart: today, today, calendar }).month, dated('April 5, 593', null).month], ['04', 'April']);
});

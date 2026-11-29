// The twins' one birthday: which date wins, what happens to ages, and the age cases the earlier reviews blocked (pure, on a calendar with no leap years).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, mergeScanResult, normalizeNpcRecord, refreshCalendarAges } from '../../modules/people/core/core.js';
import { PACK_BIRTHDAY_REASON, anchorRecordedAge, applyNpcBirthdayUpdate, normalizeNpcBirthday } from '../../modules/people/birthday/birthday.js';
import { setActiveCalendarConfig, setStoryClockSource } from '../../modules/people/calendar/calendar.js';
import { anchorCastAge } from '../../modules/people/dossier/cast-dossier-parts/entry-age.js';
import { twinBirthdays } from '../../modules/people/twins/share.js';
import { shareTwinsInView, TWIN_MARK } from '../../modules/people/twins/reply.js';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GAME = { era: 'CY', months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, at) => ({ name: NAMES[at], days })), leapYears: false };
const before = month => GAME.months.slice(0, month - 1).reduce((sum, item) => sum + item.days, 0);
const clock = (year, month, day) => ({ minutes: (year * 365 + before(month) + day - 1) * 1440, calendar: GAME });
const clockAt = (...date) => setStoryClockSource(() => clock(...date));
const at = (year, month, day) => ({ era: '', year, month: String(month).padStart(2, '0'), day });
test.afterEach(() => { setStoryClockSource(null); setActiveCalendarConfig(null); });

const person = (name, extra = {}) => ({ ...createNpcRecord(name, []), id: `npc_${name.toLowerCase()}`, ...extra });
const made = (name, month, day, extra = {}) => person(name, { birthDate: { era: '', year: null, month, day }, birthDateSource: 'generated', ...extra });
const told = (name, month, day, year = null, extra = {}) => person(name, { birthDate: { era: '', year, month, day }, birthDateSource: 'established', birthDateYearSource: year === null ? '' : 'established', ...extra });
const TWIN = { role: 'Twin sister of Ana' };
const apply = (records, changes) => records.map(record => ({ ...record, ...(changes[record.id] ?? {}) }));
const share = (records, today = null) => apply(records, twinBirthdays(records, { today }));
const dates = records => records.map(record => `${record.birthDate.year ?? '?'}-${record.birthDate.month}-${record.birthDate.day}`);

test('two made-up dates: the one stored first wins, whichever of the two names the other; running it again changes nothing', () => {
    const out = share([made('Ana', '04', 5), made('Bea', '09', 9, TWIN)]);
    assert.deepEqual(dates(out), ['?-04-5', '?-04-5']);
    assert.deepEqual(twinBirthdays(out), {});
    assert.deepEqual(dates(share([made('Bea', '09', 9, TWIN), made('Ana', '04', 5)])), ['?-09-9', '?-09-9']);
    assert.equal(out[1].birthDateSource, 'generated');
});

test('a stated or pack birthday beats a made-up one, even stored later, and is never replaced', () => {
    for (const extra of [{}, { birthDateReason: PACK_BIRTHDAY_REASON }]) {
        const out = share([made('Ana', '04', 5), told('Bea', '09', 9, null, { ...TWIN, ...extra })]);
        assert.deepEqual(dates(out), ['?-09-9', '?-09-9']);
        assert.deepEqual([out[1].birthDateSource, out[1].birthDateReason ?? ''], ['established', extra.birthDateReason ?? '']);
    }
});

test('two different pack or stated birthdays: nothing changes; the same day with the year on one side gives both the year', () => {
    assert.deepEqual(twinBirthdays([told('Ana', '04', 5), told('Bea', '09', 9, null, TWIN)]), {});
    assert.deepEqual(twinBirthdays([told('Ana', '04', 5, 590), told('Bea', '04', 5, 591, TWIN)]), {});
    assert.deepEqual(twinBirthdays([told('Ana', '04', 5, null, { birthDateReason: PACK_BIRTHDAY_REASON }), told('Bea', '04', 6, null, TWIN)]), {});
    assert.deepEqual(dates(share([told('Ana', '04', 5), told('Bea', '04', 5, 590, TWIN)])), ['590-04-5', '590-04-5']);
});

test('a look-only twin takes the other\'s date, in either order; no age is written for them', () => {
    clockAt(611, 10, 1);
    const looks = name => anchorRecordedAge(made(name, '02', 2, { apparentAge: '~34' }), undefined, at(611, 10, 1));
    const aged = anchorRecordedAge(person('Bea', { ...TWIN, age: '19' }), undefined, at(611, 10, 1));
    const out = share([looks('Ana'), aged], at(611, 10, 1));
    assert.deepEqual(dates(out), ['592-10-1', '592-10-1']);
    assert.deepEqual([out[0].age, out[0].apparentAge, out[0].birthDateYearSource, out[0].calendarAge], ['', '~34', 'derived', 19]);
    const bare = share([made('Ana', '04', 5), { ...looks('Bea'), role: TWIN.role }], at(611, 10, 1));
    assert.deepEqual(dates(bare)[0], dates(bare)[1]);
    assert.deepEqual([bare[0].birthDate.month, bare[0].birthDateYearSource], ['04', 'apparent']);
});

test('a twin with no age takes the whole date, and one holding the only age gives its year to the first one\'s day', () => {
    clockAt(611, 10, 1);
    const ana = anchorRecordedAge(person('Ana', { age: '19' }), undefined, at(611, 10, 1));
    const out = share([ana, made('Bea', '02', 2, TWIN)], at(611, 10, 1));
    assert.deepEqual([...dates(out), out[1].calendarAge, out[1].age], ['592-10-1', '592-10-1', 19, '']);
    for (const [month, year] of [['02', 592], ['12', 591]]) {
        const later = share([made('Ana', month, 2), { ...ana, id: 'npc_bea', name: 'Bea', role: TWIN.role }], at(611, 10, 1));
        assert.deepEqual([...dates(later), ...later.map(npc => npc.calendarAge)], [`${year}-${month}-2`, `${year}-${month}-2`, 19, 19]);
    }
});

test('REV-twins 2: a mother of 45 with "Arin — twin son" keeps her date and age through two dated scans', () => {
    clockAt(611, 10, 1);
    const records = [anchorRecordedAge(person('Arin', { age: '19' }), undefined, at(611, 10, 1)), anchorRecordedAge(person('Mira', { age: '45', keyRelationships: ['Arin — twin son'] }), undefined, at(611, 10, 1))];
    assert.deepEqual(twinBirthdays(records, { today: at(611, 10, 1) }), {});
});

test('REV-twins 2: tied twins with different story ages keep their own dates and ages', () => {
    clockAt(611, 10, 1);
    const records = [anchorRecordedAge(person('Ana', { age: '19' }), undefined, at(611, 10, 1)), anchorRecordedAge(person('Bea', { ...TWIN, age: '20' }), undefined, at(611, 10, 1))];
    assert.deepEqual(twinBirthdays(records, { today: at(611, 10, 1) }), {});
    // (nor with no clock at all)
    setStoryClockSource(null);
    assert.deepEqual(twinBirthdays([made('Ana', '04', 5, { age: '19' }), made('Bea', '09', 9, { ...TWIN, age: '20' })]), {});
});

// One forward run: merges at each date, the pass after each (as NPC State's write for that reply does).
function forward(ids, role, ages = ['19', '20'], read = npc => npc.age) {
    let state = { npcs: [], candidates: [], turn: 0 };
    const seen = [];
    const rows = [{ name: 'Arin', age: ages[0] }, { name: 'Brin', age: ages[1] }];
    const steps = [[611, 8, 16], [611, 11, 29], [612, 8, 20]];
    steps.forEach((date, turn) => {
        clockAt(...date);
        if (!turn) state.npcs = rows.map((row, n) => normalizeNpcRecord({ ...createNpcRecord(row.name, []), id: ids[n], ...(n ? { role } : {}) }));
        state = mergeScanResult(state, { npcs: rows.map(row => ({ id: ids[rows.indexOf(row)], name: row.name, present: true, ...(turn ? {} : { age: row.age }) })) }, { turn: turn + 1, maxNpcs: 20, archiveAfter: 50 }).state;
        const view = { order: state.npcs.map(npc => npc.id), npcs: Object.fromEntries(state.npcs.map(npc => [npc.id, npc])) };
        shareTwinsInView(view, [TWIN_MARK], clock(...date));
        state.npcs = view.order.map(id => view.npcs[id]);
        seen.push(state.npcs.map(read).join('/'));
    });
    return seen;
}

test('REV-twins3 1: forward play (19 and 20 at one date, later 11/29 and the next year) never advances an age beyond the plain-brother run', () => {
    for (let n = 0; n < 14; n += 1) {
        const ids = [`npc_a${n}`, `npc_c${(n * 3) % 14}`];
        assert.deepEqual(forward(ids, 'Twin brother of Arin'), forward(ids, 'Brother of Arin'), ids.join(' '));
    }
});

test('REV-twins3 1, shared: 19-year-old twins over the same three dates grow no faster than the calendar', () => {
    for (let n = 0; n < 14; n += 1) {
        const ids = [`npc_a${n}`, `npc_c${(n * 3) % 14}`];
        const seen = forward(ids, 'Twin brother of Arin', ['19', '19'], npc => `${npc.age}@${npc.birthDate.year}-${npc.birthDate.month}-${npc.birthDate.day}`);
        const one = '19@592-08-16';
        assert.deepEqual(seen.slice(0, 2), [`${one}/${one}`, `${one}/${one}`], ids.join(' '));
        assert.equal(seen[2], '20@592-08-16/20@592-08-16', 'a year later: one birthday, one year more');
    }
});

test('REV-twins 3: a dated scan after the share records no birthday or age change', () => {
    clockAt(611, 10, 1);
    const rows = [{ id: 'npc_ana', name: 'Ana' }, { id: 'npc_bea', name: 'Bea' }];
    let state = { npcs: rows.map((row, k) => normalizeNpcRecord({ ...createNpcRecord(row.name, []), id: row.id, ...(k ? TWIN : {}) })), candidates: [], turn: 0 };
    state.npcs = share(state.npcs, at(611, 10, 1));
    assert.equal(dates(state.npcs)[0], dates(state.npcs)[1]);
    for (const turn of [1, 2]) state = mergeScanResult(state, { npcs: rows.map(row => ({ ...row, present: true })) }, { turn, maxNpcs: 20, archiveAfter: 50 }).state;
    assert.deepEqual(state.npcs.map(npc => [npc.fieldChanges?.birthDate, npc.fieldChanges?.age]), [[undefined, undefined], [undefined, undefined]]);
    assert.equal(dates(state.npcs)[0], dates(state.npcs)[1]);
});

test('REV-twins2 3: same-age twins read on one dated reply always share (not half the time)', () => {
    clockAt(611, 10, 1);
    for (let n = 0; n < 40; n += 1) {
        const records = [`Ana${n}`, `Bea${n}`].map((name, k) => anchorRecordedAge(person(name, { age: '19', ...(k ? { role: `Twin sister of Ana${n}` } : {}) }), undefined, at(611, 10, 1)));
        const out = share(records, at(611, 10, 1));
        assert.deepEqual([...dates(out)], [dates(out)[0], dates(out)[0]]);
        assert.deepEqual(out.map(npc => [npc.age, npc.calendarAge]), [['19', 19], ['19', 19]]);
    }
});

test('two pack twins aged from the world\'s start, with made-up days, share one date and keep their age', () => {
    clockAt(611, 10, 1);
    const pack = (name, extra) => anchorCastAge(normalizeNpcBirthday(person(name, { age: '18', ...extra })), { worldStart: at(611, 10, 1), today: at(611, 10, 1) });
    for (let n = 0; n < 20; n += 1) {
        const out = share([pack(`Ana${n}`), pack(`Bea${n}`, { role: `Twin sister of Ana${n}` })], at(611, 10, 1));
        assert.equal(dates(out)[0], dates(out)[1]);
        assert.deepEqual(out.map(npc => npc.calendarAge), [18, 18]);
    }
});

test('REV-twins2 2: a live read never runs the pass; the pass gives the same dates at any later clock', () => {
    const records = [made('Ana', '04', 5), made('Bea', '09', 9, TWIN)];
    clockAt(611, 10, 1);
    assert.deepEqual(dates(refreshCalendarAges(structuredClone(records))), ['?-04-5', '?-09-9']);
    const dated = () => [anchorRecordedAge(person('Ana', { age: '19' }), undefined, at(611, 3, 1)), anchorRecordedAge(person('Bea', { ...TWIN, age: '19' }), undefined, at(611, 10, 1))];
    const first = dates(share(dated(), at(611, 10, 1)));
    clockAt(612, 2, 1);
    assert.deepEqual(dates(share(dated(), null)), first, 'no date of its own in the result');
});

test('a stated birthday for one twin is followed by the made-up one; two stated apart stay apart', () => {
    clockAt(611, 10, 1);
    const pair = share([made('Ana', '04', 5), made('Bea', '09', 9, TWIN)]);
    const stated = [pair[0], applyNpcBirthdayUpdate(pair[1], { birthDate: { month: '07', day: 7 }, birthDateState: 'correct' })];
    const out = share(stated, at(611, 10, 1));
    assert.deepEqual(dates(out), ['?-07-7', '?-07-7']);
    const apart = [applyNpcBirthdayUpdate(out[0], { birthDate: { month: '01', day: 3 }, birthDateState: 'correct' }), out[1]];
    assert.deepEqual(twinBirthdays(apart, { today: at(611, 10, 1) }), {});
});

test('a birthday the reader locked is not moved, and without the mark the view is untouched', () => {
    assert.deepEqual(twinBirthdays([made('Ana', '04', 5), made('Bea', '09', 9, { ...TWIN, manualProfileFields: ['birthDate'] })]), {});
    const records = [made('Ana', '04', 5), made('Bea', '09', 9, TWIN)];
    const view = { order: records.map(npc => npc.id), npcs: Object.fromEntries(records.map(npc => [npc.id, npc])) };
    const kept = JSON.stringify(view);
    for (const rules of [undefined, [], ['ageAnchor', 'foeSteps']]) assert.deepEqual(shareTwinsInView(view, rules, null), {});
    assert.equal(JSON.stringify(view), kept);
    assert.deepEqual(Object.keys(shareTwinsInView(view, [TWIN_MARK], null)), ['npc_bea']);
});

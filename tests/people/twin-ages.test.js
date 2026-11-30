// A date counted from a stated age is never moved: in a consistent story with marked scan rows, a reply that states an age stores that age for a twin
// whenever it does for a plain sibling (merges at each date, the twin pass after each, as NPC State's write for that reply does).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { applyNpcBirthdayUpdate } from '../../modules/people/birthday/birthday.js';
import { deriveAgeFromBirthDate, getActiveCalendarConfig, setStoryClockSource } from '../../modules/people/calendar/calendar.js';
import { shareTwinsInView, TWIN_MARK } from '../../modules/people/twins/reply.js';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GAME = { era: 'CY', months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, at) => ({ name: NAMES[at], days })), leapYears: false };
const before = month => GAME.months.slice(0, month - 1).reduce((sum, item) => sum + item.days, 0);
const clock = (year, month, day) => ({ minutes: (year * 365 + before(month) + day - 1) * 1440, calendar: GAME });
// A day number as [year, month, day].
const dateOf = number => {
    let [rest, month] = [number % 365, 1];
    while (rest >= GAME.months[month - 1].days) { rest -= GAME.months[month - 1].days; month += 1; }
    return [Math.floor(number / 365), month, rest + 1];
};
const on = ([year, month, day]) => ({ era: '', year, month: String(month).padStart(2, '0'), day });
test.afterEach(() => setStoryClockSource(null));

const WHO = ['Arin', 'Brin'];
const MARKED = { ageState: 'correct', ageReason: 'The story states this age.' };

// `steps`: [[date, [[0 Arin | 1 Brin, stated age?]]]]. `order`: who is stored first. The tie arrives at step `tieFrom`. → per step, each one's age and date.
function run(ids, role, order, steps, tieFrom, start = records => records) {
    const records = WHO.map((name, who) => normalizeNpcRecord({ ...createNpcRecord(name, []), id: ids[who] }));
    let state = { npcs: start(order === 'AB' ? records : [records[1], records[0]]), candidates: [], turn: 0 };
    return steps.map(([date, rows], turn) => {
        if (turn === tieFrom) state.npcs = state.npcs.map(npc => (npc.name === 'Brin' ? { ...npc, role } : npc));
        setStoryClockSource(() => clock(...date));
        const seen = rows.map(([who, age]) => ({ id: ids[who], name: WHO[who], present: true, ...(age ? { age, ...MARKED } : {}) }));
        state = mergeScanResult(state, { npcs: seen }, { turn: turn + 1, maxNpcs: 20, archiveAfter: 50 }).state;
        const view = { order: state.npcs.map(npc => npc.id), npcs: Object.fromEntries(state.npcs.map(npc => [npc.id, npc])) };
        shareTwinsInView(view, [TWIN_MARK], clock(...date));
        state.npcs = view.order.map(id => view.npcs[id]);
        return WHO.map(name => {
            const { age, birthDate } = state.npcs.find(npc => npc.name === name);
            return { age: Number(age) || null, birthDate: { ...birthDate } };
        });
    });
}
const both = (ids, order, steps, tieFrom, start) => ['Twin brother of Arin', 'Brother of Arin'].map(role => run(ids, role, order, steps, tieFrom, start));

test('REV-DROP9C2-A run 2614, in both stored orders, with later statements for both: every stated age is the one stored', () => {
    // Born between 591-04-29 and 591-07-01: every age row here is true.
    const steps = [[[611, 4, 2], []], [[611, 7, 1], [[0, '20'], [1]]], [[611, 7, 2], [[0], [1, '20']]], [[612, 4, 28], [[0, '20'], [1]]],
        [[612, 4, 28], [[0], [1, '20']]], [[612, 7, 1], [[0, '21'], [1]]], [[612, 7, 2], [[0], [1, '21']]], [[613, 4, 28], [[0, '21'], [1, '21']]], [[613, 7, 1], [[0, '22'], [1, '22']]]];
    for (const order of ['AB', 'BA']) {
        const [twin, plain] = both(['npc_a2614', 'npc_c2614'], order, steps, 1);
        steps.forEach(([date, rows], step) => {
            for (const [who, age] of rows) if (age) assert.deepEqual([twin[step][who].age, plain[step][who].age], [Number(age), Number(age)], `${order} ${date} ${WHO[who]}`);
        });
        assert.deepEqual(twin.at(-1)[0].birthDate, twin.at(-1)[1].birthDate, `${order}: they share the counted date`);
    }
});

// The reviewer's random schedules (fuzz-ages3), the consistent kind: both born on one day, every stated age true.
function schedule(n) {
    let seed = n * 7919 + 13;
    const random = size => { seed = (seed * 48271) % 2147483647; return seed % size; };
    const born = dateOf(591 * 365 + random(365));
    let day = 611 * 365 + random(365);
    const count = 3 + random(7);
    const steps = [];
    for (let k = 0; k < count; k += 1) {
        day += [0, 1, 20, 90, 200, 300, 420][random(7)];
        const date = dateOf(day);
        const age = date[0] - born[0] - (date[1] < born[1] || (date[1] === born[1] && date[2] < born[2]) ? 1 : 0);
        const rows = [0, 1].filter(() => random(4) > 0).map(who => (random(3) === 0 || k === 0 ? [who, String(age)] : [who]));
        steps.push([date, rows]);
    }
    return { steps, ids: [`npc_a${n}`, `npc_c${(n * 7) % 4001}`], order: n % 2 ? 'AB' : 'BA', tieFrom: random(count) };
}

test('4000 consistent random stories: a reply that states an age stores it wherever the plain-sibling run does, and no date kept at the end denies one', () => {
    const broken = [];
    let shared = 0;
    for (let n = 0; n < 4000; n += 1) {
        const { steps, ids, order, tieFrom } = schedule(n);
        const [twin, plain] = both(ids, order, steps, tieFrom);
        const config = getActiveCalendarConfig();
        const holds = (rows, who, date, age) => rows.at(-1)[who].birthDate.year === null || deriveAgeFromBirthDate(rows.at(-1)[who].birthDate, on(date), config) === Number(age);
        steps.forEach(([date, rows], step) => {
            for (const [who, age] of rows) {
                if (!age) continue;
                if (plain[step][who].age === Number(age) && twin[step][who].age !== Number(age)) broken.push(`${n} step ${step}: ${WHO[who]} stated ${age}, stored ${twin[step][who].age}`);
                if (holds(plain, who, date, age) && !holds(twin, who, date, age)) broken.push(`${n} step ${step}: ${WHO[who]}'s last date denies ${age}`);
            }
        });
        if (JSON.stringify(twin.at(-1)[0].birthDate) === JSON.stringify(twin.at(-1)[1].birthDate)) shared += 1;
    }
    assert.deepEqual(broken.slice(0, 5), [], `${broken.length} broken`);
    assert.ok(shared > 500, `many pairs still share: ${shared}`);
});

test('a twin who took the other\'s stated day, then states an age, counts it as anyone with a made-up day does; the stated day stays', () => {
    const stated = records => records.map(npc => (npc.name === 'Arin' ? applyNpcBirthdayUpdate(npc, { birthDate: { month: '07', day: 7 }, birthDateState: 'establish' }) : npc));
    const steps = [[[611, 3, 1], [[0], [1]]], [[611, 4, 2], [[0], [1, '20']]], [[611, 8, 1], [[0], [1]]]];
    for (const order of ['AB', 'BA']) {
        const [twin, plain] = both(['npc_a1', 'npc_c7'], order, steps, 0, stated);
        assert.deepEqual(twin[0][1].birthDate, twin[0][0].birthDate, `${order}: Brin takes the stated day`);
        assert.deepEqual([twin[1][1].age, plain[1][1].age], [20, 20], order);
        assert.deepEqual([twin.at(-1)[0].birthDate.month, twin.at(-1)[0].birthDate.day], ['07', 7], `${order}: the stated day stands`);
        assert.deepEqual(twin.at(-1)[1], plain.at(-1)[1], `${order}: Brin ends as a plain brother would`);
    }
});

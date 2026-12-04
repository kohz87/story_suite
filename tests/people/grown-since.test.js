// "GROWN SINCE LAST SEEN": after a time jump, who crossed a life stage, told once in the reply after it (a swipe of that reply hears it again).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord } from '../../modules/people/core/core.js';
import { grownSinceLine } from '../../modules/people/away/grown-since.js';
import { createGrownHosted } from '../../modules/people/runtime/runtime-hosted-parts/grown.js';
import { director, npc, suite } from './away.helpers.js';

const at = year => ({ era: '', year, month: '06', day: 1 });
const born = (name, year, extra = {}) => npc(name, { birthDate: { era: '', year, month: '01', day: 1 }, birthDateSource: 'established', birthDateYearSource: 'derived', ...extra });
const line = (npcs, from = 600, to = 605) => grownSinceLine(npcs, { from: at(from), to: at(to), calendar: null });
const TAIL = 'When they appear, describe them as they look now; who they are stays the same.';

test('the line, exactly as approved', () => {
    assert.equal(line([born('Mirel', 591, { seenCount: 9 }), born('Astra', 586, { seenCount: 3 })], 600, 605),
        `GROWN SINCE LAST SEEN: Mirel, 14 (was 9), now a young teen; Astra, 19 (was 14), now an adult. ${TAIL}`);
});

test('each stage by its words; nobody crossing says nothing', () => {
    const one = (age, grown) => line([born('Pip', 600 - age)], 600, 600 + grown);
    assert.match(one(12, 1), /13 \(was 12\), now a young teen\./);
    assert.match(one(15, 1), /now a teen\./);
    assert.match(one(17, 1), /now an adult\./);
    assert.match(one(59, 1), /now an elder\./);
    assert.equal(one(18, 20), '');
    assert.equal(one(13, 2), '');
    assert.equal(line([born('Pip', 591)], 605, 600), '', 'a clock set back');
    assert.equal(grownSinceLine([born('Pip', 591)], { from: null, to: at(605), calendar: null }), '');
});

test('the dead, slow-ageing peoples, a locked age and an unknown year are left out; at most six, nearest and most known first', () => {
    const left = [born('Dead', 591, { lifeState: 'deceased', lifeStateCertainty: 'explicit' }), born('Elf', 591, { species: 'elf' }), born('Dwarf', 591, { species: 'hill dwarf' }),
        born('Locked', 591, { manualProfileFields: ['age'] }), npc('Yearless', { age: '9' })];
    assert.equal(line(left), '');
    assert.match(line([born('Rough', 591, { birthDateYearSource: 'apparent' })]), /Rough, about 14 \(was about 9\), now a young teen/, 'a rough year from the looks counts too');
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name, seen) => born(name, 591, { seenCount: seen }));
    const out = line([...many, born('Here', 591, { present: true })]);
    assert.deepEqual([...out.matchAll(/(\w+), 14 \(was 9\)/g)].map(match => match[1]), ['Here', 'g', 'f', 'e', 'd', 'c']);
});

test('on a real host: told after the jump to those known before it, again on a swipe of that reply, and not after it', async () => {
    const stand = director();
    const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const calendar = { era: '', months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, index) => ({ name: NAMES[index], days })), leapYears: false };
    Object.assign(stand.queries, { 'director.calendar': () => calendar, 'time.jumpMinutes': () => 360 });
    const s = await suite({ modules: [stand] });
    const START = 600 * 365 * 1440;
    await s.keys([], START);
    await s.say();
    const people = [born('Mirel', 591), born('Newcomer', 591)].map(item => ({ ...createNpcRecord(item.name, []), ...item }));
    const write = async list => {
        const source = s.host.store.sourceAt(s.host.store.headIndex());
        const out = await s.host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view: { v: 1, order: list.map(item => item.id), npcs: Object.fromEntries(list.map(item => [item.id, item])) } });
        assert.equal(out.ok, true, JSON.stringify(out));
    };
    await write([people[0]]);
    await s.say();
    const jumpReply = s.host.store.headIndex();
    await s.keys(undefined, START + 5 * 365 * 1440);
    await write(people);   // (the jump reply's own scan adds someone: not known before the jump)
    const told = (head, live = people) => createGrownHosted({ headIndex: () => head, adapterMeters: () => s.adapter }).grownSinceNote({ npcs: live });
    const expected = `GROWN SINCE LAST SEEN: Mirel, 14 (was 9), now a young teen. ${TAIL}`;
    assert.equal(told(jumpReply), expected);
    await s.say();
    assert.equal(told(jumpReply), expected, 'the reply being swiped stands on the jump reply: the same line');
    assert.equal(told(s.host.store.headIndex()), '', 'after that reply it is not told again');
    // The reply being replaced records Mirel's death: the runtime's dossiers hold it, the jump reply's own state does not.
    await s.say();
    const dead = { ...people[0], lifeState: 'deceased', lifeStateCertainty: 'explicit' };
    await write([dead, people[1]]);
    assert.equal(told(jumpReply, [dead, people[1]]), expected);
    await s.swipe();
    assert.equal(told(jumpReply), expected);
});

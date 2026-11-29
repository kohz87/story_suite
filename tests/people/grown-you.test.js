// {{user}} on the "GROWN SINCE LAST SEEN" line: told first when their kept age crossed a life stage during a time jump, counted in the six.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
import { grownSinceLine } from '../../modules/people/away/grown-since.js';
import { createGrownHosted } from '../../modules/people/runtime/runtime-hosted-parts/grown.js';
import { npc } from './away.helpers.js';

const at = year => ({ era: '', year, month: '06', day: 1 });
const born = (name, year, extra = {}) => npc(name, { birthDate: { era: '', year, month: '01', day: 1 }, birthDateSource: 'established', birthDateYearSource: 'derived', ...extra });
const line = (npcs, you, from = at(600), to = at(605)) => grownSinceLine(npcs, { from, to, calendar: null, you });
const TAIL = 'When they appear, describe them as they look now; who they are stays the same.';

test('You come first, in the same words, and alone are still told', () => {
    assert.equal(line([born('Mirel', 591, { present: true, followed: true })], { was: 12, now: 16 }),
        `GROWN SINCE LAST SEEN: You, 16 (was 12), now a teen; Mirel, 14 (was 9), now a young teen. ${TAIL}`);
    assert.equal(line([], { was: 12, now: 16 }), `GROWN SINCE LAST SEEN: You, 16 (was 12), now a teen. ${TAIL}`);
    assert.equal(line([], { was: 12, now: 16 }, null, null), `GROWN SINCE LAST SEEN: You, 16 (was 12), now a teen. ${TAIL}`, 'no date of NPC State\'s own is needed');
});

test('no stage crossed, a missing age and a clock set back say nothing of You', () => {
    for (const you of [{ was: 18, now: 22 }, { was: null, now: 16 }, { was: 12, now: null }, { was: 16, now: 12 }, null, undefined]) assert.equal(line([], you), '', JSON.stringify(you));
    assert.match(line([born('Mirel', 591)], { was: 18, now: 22 }), /^GROWN SINCE LAST SEEN: Mirel, /u);
});

test('You count in the six', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name, seen) => born(name, 591, { seenCount: seen }));
    const out = line(many, { was: 12, now: 16 });
    assert.deepEqual([...out.matchAll(/(\w+), \d+ \(was \d+\)/gu)].map(match => match[1]), ['You', 'g', 'f', 'e', 'd', 'c']);
});

test('on a real store: your kept age crosses a stage in a jump and is told once; an age first said in the jump reply is not', async t => {
    t.mock.method(console, 'warn', () => {});
    const s = await ersveilLines();
    try {
        const note = (head = s.host.store.headIndex()) => createGrownHosted({ headIndex: () => head, adapterMeters: () => s.adapter })
            .grownSinceNote({ npcs: (s.host.head().domains.people?.order ?? []).map(id => normalizeNpcRecord(s.host.head().domains.people.npcs[id])) });
        const clock = async year => assert.equal((await s.host.sdk.command('director.clock', { year, month: 11, day: 2, minutes: 420 })).ok, true);
        await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
        await s.say('Quiet.', []);
        await clock(614);
        assert.equal(note(), '', 'no age kept');
        await s.say('You look down.', ['~ you age: 10']);
        assert.equal(note(), '', 'the age reply is no jump');
        // The reader's clock jumps on the very reply that first said the age: there was no age before it.
        await clock(618);
        assert.equal(s.host.sdk.query('scene.age').age, 14);
        assert.equal(note(), '', 'an age first said in the jump reply');
        await s.say('Seasons.', []);
        await clock(620);
        const jumped = s.host.store.headIndex();
        const expected = `GROWN SINCE LAST SEEN: You, 16 (was 14), now a teen. ${TAIL}`;
        assert.equal(note(), expected);
        await s.say('Evening.', []);
        assert.equal(note(jumped), expected, 'the reply being swiped stands on the jump reply: the same line');
        assert.equal(note(), '', 'after that reply it is not told again');
        await s.swipe('Another evening.', []);
        assert.equal(note(jumped), expected);
    } finally { s.close(); }
});

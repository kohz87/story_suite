// Background lives, the choice alone: who may move on when a story day passed, how it went, and which older rows go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { daysSince, movedOn, rowsToDrop } from '../../../modules/director/lives/choose.js';
import { LIMITS, goalKey, livesDomain, readLives } from '../../../modules/director/lives/domain.js';

// Reply 1 began day 1, reply 10 day 30, reply 20 day 49: on day 50 someone last seen at 20 was seen a day ago, at 10 twenty days, at 1 forty-nine.
const marks = [[1, 1], [10, 30], [20, 49]];
const lives = (rows = {}, told = {}, day = 49) => readLives({ rows, told, now: [{ day, seed: 'seed', marks }] });
const who = (person, seenTurn = 10, extra = {}) => ({ person, goal: `the goal of ${person}`, seenTurn, ...extra });
const names = drawn => drawn.map(row => row.person);

test('empty world draws nobody', () => {
    assert.deepEqual(movedOn({ people: [], lives: lives(), day: 50 }), []);
    assert.deepEqual(rowsToDrop({ lives: lives(), added: [], day: 50, goalOf: () => '' }), []);
    assert.deepEqual(livesDomain.validate(livesDomain.initial()), []);
});

test('days since: by the mark their last reply falls under; before the first mark it is long ago', () => {
    assert.deepEqual([daysSince(20, marks, 50), daysSince(12, marks, 50), daysSince(1, marks, 50), daysSince(1, marks.slice(1), 50)], [1, 20, 49, Infinity]);
});

test('one from each group, the same whatever order they come in', () => {
    const people = [1, 10, 20].flatMap(turn => ['a', 'b', 'c', 'd'].map(name => who(`npc_${name}${turn}`, turn)));
    const drawn = movedOn({ people, lives: lives(), day: 50 });
    assert.deepEqual(names(drawn).map(name => name.slice(5)), ['20', '10', '1']);
    assert.deepEqual(movedOn({ people: [...people].reverse(), lives: lives(), day: 50 }), drawn);
    assert.deepEqual(names(movedOn({ people: [who('npc_now', 20)], lives: lives(), day: 49 })), [], 'someone seen this very day has not been away');
});

test('present, away, dead, agenda, left out: never; nor the player, anyone with no goal or never met', () => {
    for (const field of ['present', 'withYou', 'away', 'dead', 'agenda', 'leaveOut', 'player']) assert.deepEqual(movedOn({ people: [who('npc_a', 10, { [field]: true })], lives: lives(), day: 50 }), [], field);
    for (const extra of [{ goal: ' ' }, { goal: undefined }, { seenTurn: 0 }, { seenTurn: undefined }]) assert.deepEqual(movedOn({ people: [who('npc_a', 10, extra)], lives: lives(), day: 50 }), []);
    assert.equal(movedOn({ people: [who('npc_a')], lives: lives(), day: 50 }).length, 1);
});

test('how it went: five, three and two in ten; four, two and four for someone long gone', () => {
    const count = turn => {
        const found = { headway: 0, setback: 0, done: 0 };
        for (let i = 0; i < 3000; i += 1) found[movedOn({ people: [who(`npc_${i}`, turn)], lives: lives(), day: 50 })[0].how] += 1;
        return Object.values(found).map(n => Math.round(n / 300));
    };
    assert.deepEqual(count(10), [5, 3, 2]);
    assert.deepEqual(count(1), [4, 2, 4]);
});

test('a rest of seven days after a draw; a goal reached is not drawn again until it changes', () => {
    const row = (day, how, goal = goalKey('the goal of npc_a')) => ({ lv_00000001: { person: 'npc_a', day, goal, how } });
    const drawn = rows => names(movedOn({ people: [who('npc_a')], lives: lives(rows), day: 50 }));
    assert.deepEqual([drawn(row(44, 'headway')), drawn(row(43, 'headway')), drawn(row(20, 'done')), drawn(row(20, 'done', goalKey('an older goal')))], [[], ['npc_a'], [], ['npc_a']]);
});

test('24 rows never stall the draw: the oldest go, and so do the told, the old and the ones drawn again', () => {
    const rows = Object.fromEntries(Array.from({ length: LIMITS.rows }, (_, i) => [`lv_${String(i).padStart(8, '0')}`, { person: `npc_${i}`, day: 20 + i, goal: goalKey(`goal ${i}`), how: 'headway' }]));
    const added = [{ person: 'npc_new' }, { person: 'npc_5' }];
    assert.deepEqual(rowsToDrop({ lives: lives(rows), added, day: 50, goalOf: () => '' }), ['lv_00000005', 'lv_00000000']);
    assert.deepEqual(rowsToDrop({ lives: lives(rows), added: [], day: 82, goalOf: () => '' }), ['lv_00000000', 'lv_00000001'], 'sixty story days');
    assert.equal(rowsToDrop({ lives: lives(rows), added: [], day: 22, goalOf: () => '' }).length, 21, 'days the clock went back over');
    const told = { lv_00000003: 9, lv_00000023: 9 };
    assert.deepEqual(rowsToDrop({ lives: lives(rows, told), added: [], day: 46, goalOf: () => '' }), ['lv_00000003'], 'told, and its rest is over');
    const done = { ...rows, lv_00000003: { ...rows.lv_00000003, how: 'done' } };
    assert.deepEqual(rowsToDrop({ lives: lives(done, told), added: [], day: 46, goalOf: () => goalKey('goal 3') }), [], 'a goal still held and reached stays');
});

test('the store refuses what is not a row, a mark or a day, and keeps no words of the goal', () => {
    const row = { person: 'npc_a', day: 4, goal: goalKey('find the bell'), how: 'done' };
    const good = { rows: { lv_00000001: row }, told: { lv_00000001: 3 }, now: [{ day: 4, seed: 'x', marks: [[1, 4]] }] };
    assert.deepEqual(livesDomain.validate(good), []);
    for (const bad of [{ ...good, rows: { x: row } }, { ...good, rows: { lv_00000001: { ...row, text: 'find the bell' } } }, { ...good, rows: { lv_00000001: { ...row, how: 'lost' } } }, { ...good, told: { lv_00000001: 'now' } }, { ...good, now: [{ day: 4 }] }, { ...good, now: 4 }, { ...good, more: 1 }, null]) assert.ok(livesDomain.validate(bad).length, JSON.stringify(bad));
    assert.equal(goalKey('Find  the bell'), goalKey('find the bell'));
});

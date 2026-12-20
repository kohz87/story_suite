// The one secret to ask for next (modules/director/ready/pick.js): who may be asked, the waits, the rests and the order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { givenUp, pickAsk, pickSecret } from '../../../modules/director/ready/pick.js';

const who = (id, extra = {}) => ({ person: `npc_${id}`, name: id, note: `sec_${id}`, ready: true, present: true, seen: 9, ...extra });
const row = (id, turn, out, extra = {}) => ({ id: `rd_${id}${turn}`, person: `npc_${id}`, note: `sec_${id}`, day: 1, turn, out, ...extra });
const pick = ({ people, rows = [], turn = 100, day = 5, told = () => false }) => { const got = pickSecret({ people, rows, turn, day, told }); return got.person ?? got.why; };

test('six replies present before an ask: the seventh may carry one', () => {
    assert.equal(pick({ people: [who('a', { seen: 5 })] }), 'none');
    assert.equal(pick({ people: [who('a', { seen: 6 })] }), 'npc_a');
});

test('not ready, not here, or nothing left: nobody', () => {
    for (const extra of [{ ready: false }, { present: false }, { note: null }]) assert.equal(pick({ people: [who('a', extra)] }), 'none');
    assert.equal(pick({ people: [] }), 'none');
});

test('three replies between two tellings, whoever told, asked for or not, or told by the scan after the reply', () => {
    const people = [who('a')];
    for (const told of [row('b', 97, 'told'), row('b', 97, 'told', { own: true })]) {
        assert.equal(pick({ people, rows: [told], turn: 100 }), 'wait');
        assert.equal(pick({ people, rows: [told], turn: 101 }), 'npc_a');
    }
    const missed = [row('b', 97, 'missed')];
    assert.equal(pick({ people, rows: missed, turn: 100 }), 'npc_a', 'a miss is no telling');
    assert.equal(pick({ people, rows: missed, turn: 100, told: (person, note) => note === 'sec_b' }), 'wait', 'but its secret is out now');
});

test('one telling a person a story day, across a skip; with no clock only replies count', () => {
    const rows = [row('a', 90, 'told', { note: 'sec_first', day: 5 })];
    assert.equal(pick({ people: [who('a')], rows, day: 5 }), 'wait');
    assert.equal(pick({ people: [who('a'), who('b')], rows, day: 5 }), 'npc_b', 'someone else may');
    assert.equal(pick({ people: [who('a')], rows, day: 6 }), 'npc_a', 'the next day');
    assert.equal(pick({ people: [who('a')], rows: [{ ...rows[0], day: null }], day: null }), 'npc_a', 'no clock');
});

test('a rest: three misses or five holds within the last twelve turns, and it ends when they leave the window', () => {
    const people = [who('a')];
    const misses = [row('a', 89, 'missed'), row('a', 92, 'missed'), row('a', 95, 'missed')];
    assert.equal(pick({ people, rows: misses, turn: 101 }), 'none');
    assert.equal(pick({ people, rows: misses, turn: 102 }), 'npc_a');
    const holds = [91, 92, 93, 94, 95].map(turn => row('a', turn, 'held:danger'));
    assert.equal(pick({ people, rows: holds.slice(1), turn: 100 }), 'npc_a', 'four holds');
    assert.equal(pick({ people, rows: holds, turn: 100 }), 'none');
    assert.equal(pick({ people: [who('a', { note: 'sec_other' })], rows: misses, turn: 100 }), 'npc_a', 'another secret of theirs is not at rest');
    assert.equal(pick({ people, rows: [row('a', 95, null), row('a', 96, null), row('a', 97, null)], turn: 100 }), 'none', 'three replies in a row with no change line at all');
    assert.equal(pick({ people, rows: [row('a', 96, null), row('a', 97, null)], turn: 100 }), 'npc_a', 'one or two stopped replies do not rest it');
});

test('two asks in a row passed over start the wait of three replies; a held or told one between them does not', () => {
    const people = [who('a'), who('b'), who('c')];
    const ask = (rows, turn) => { const got = pickAsk({ people, rows, turn, day: 5, told: () => false }); return got.person ?? got.why; };
    for (const out of ['missed', null]) {
        assert.equal(ask([row('a', 97, out)], 98), 'npc_b', 'one: the next at once');
        assert.deepEqual([98, 100, 101, 102].map(turn => ask([row('a', 97, out), row('b', 98, out)], turn)), ['wait', 'wait', 'wait', 'npc_c']);
    }
    assert.equal(ask([row('a', 97, 'missed'), row('b', 98, 'held:danger')], 99), 'npc_b');
});

test('order: held the last time first, then the one waiting longest, then the id', () => {
    const people = [who('c'), who('b'), who('a')];
    assert.equal(pick({ people }), 'npc_a');
    assert.equal(pick({ people, rows: [row('a', 98, 'missed')] }), 'npc_b', 'never asked waits longest');
    assert.equal(pick({ people, rows: [row('a', 97, 'missed'), row('b', 96, 'missed'), row('c', 98, 'missed')] }), 'npc_b');
    assert.equal(pick({ people, rows: [row('c', 99, 'held:danger')] }), 'npc_c', 'the held one again');
    assert.equal(pick({ people, rows: [row('c', 98, 'held:danger'), row('c', 99, 'missed')] }), 'npc_a', 'held before, not the last time');
});

test('same state, same pick, whatever order the people come in', () => {
    const rows = [row('b', 90, 'missed'), row('a', 91, 'held:aside')];
    const people = [who('a'), who('b'), who('c')];
    assert.deepEqual(pickSecret({ people, rows, turn: 100, day: 1, told: () => false }), pickSecret({ people: [...people].reverse(), rows: [...rows], turn: 100, day: 1, told: () => false }));
});

test('news: what happened here today, else a secret, else other news; never asked for while a telling is too near', () => {
    const asked = [];
    const ask = ({ news, people = [], rows = [], turn = 100 }) => {
        asked.length = 0;
        const got = pickAsk({ people, rows, turn, day: 5, told: () => false, news: () => { asked.push(turn); return news; } });
        return got.event?.id ?? got.person ?? got.why;
    };
    const [today, other] = [{ id: 'ev_here', today: true }, { id: 'ev_far', today: false }];
    assert.equal(ask({ news: [today, other], people: [who('a')] }), 'ev_here');
    assert.equal(ask({ news: [other], people: [who('a')] }), 'npc_a');
    assert.equal(ask({ news: [other] }), 'ev_far');
    assert.equal(ask({ news: [] }), 'none');
    const told = (turn, what) => ({ id: `rd_${turn}`, ...what, day: 5, turn, out: 'told' });
    assert.deepEqual([ask({ news: [today], rows: [told(97, { person: 'npc_b', note: 'sec_b' })] }), asked.length], ['wait', 0], 'the costly question is not asked');
    assert.equal(ask({ news: [today], rows: [told(96, { person: 'npc_b', note: 'sec_b' })] }), 'ev_here');
    assert.deepEqual([ask({ news: [today], people: [who('a')], rows: [told(94, { event: 'ev_x' })] }), asked.length], ['npc_a', 0], 'six replies between two tellings of news');
    assert.equal(ask({ news: [today], rows: [told(93, { event: 'ev_x' })] }), 'ev_here');
    const held = turn => ({ id: `rd_${turn}`, event: 'ev_here', day: 5, turn, out: 'held:danger' });
    assert.equal(ask({ news: [today, other], rows: [95, 96, 97, 98, 99].map(held) }), 'ev_far', 'five holds rest it');
});

test('news: given up after two misses in the last twelve turns, once', () => {
    const miss = (turn, out = 'missed') => ({ id: `rd_${turn}`, event: 'ev_a', day: 5, turn, out });
    assert.deepEqual(givenUp({ rows: [miss(98)], turn: 100 }), []);
    assert.deepEqual(givenUp({ rows: [miss(90), miss(98)], turn: 100 }), ['ev_a']);
    assert.deepEqual(givenUp({ rows: [miss(87), miss(98)], turn: 100 }), []);
    assert.deepEqual(givenUp({ rows: [miss(90), miss(98)], marks: { ev_a: { s: 'dropped', turn: 99 } }, turn: 100 }), []);
    assert.deepEqual(givenUp({ rows: [miss(90, 'told'), miss(98)], turn: 100 }), []);
    assert.deepEqual(givenUp({ rows: [miss(96, null), miss(98, null)], turn: 100 }), ['ev_a'], 'passed over without any change line');
});

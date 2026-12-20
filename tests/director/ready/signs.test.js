// The small sign that may come before a secret, the choice alone, and the wait it puts on the next request.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickAsk } from '../../../modules/director/ready/pick.js';
import { anySign, signLine, signsDue } from '../../../modules/director/ready/signs.js';

const person = (name, extra = {}) => ({ person: `npc_${name}`, note: `sec_${name}`, name, present: true, ready: true, seen: 9, ...extra });
const row = (extra = {}) => ({ person: 'npc_ann', note: 'sec_ann', day: 1, turn: 1, out: 'missed', ...extra });
const due = ({ people = [person('ann')], rows = [], signs = {}, turn = 20, told = () => false } = {}) => signsDue({ people: () => people, rows, signs, turn, told }).map(one => one.person);

test('from the fourth reply they are in, for someone here, gate open or not, and once for a secret', () => {
    assert.deepEqual([2, 3].map(seen => due({ people: [person('ann', { seen })] }).length), [0, 1]);
    assert.deepEqual(due({ people: [person('ann', { ready: false })] }), ['npc_ann']);
    assert.deepEqual(due({ people: [person('ann', { present: false }), person('bo', { note: null })] }), []);
    assert.deepEqual(due({ signs: { sec_ann: 2 } }), []);
});

test('never for a held secret; three replies after any telling; people are asked of only then', () => {
    assert.deepEqual(due({ rows: [row({ out: 'held:danger' })] }), []);
    assert.deepEqual(due({ rows: [row({ out: 'missed' })] }), ['npc_ann']);
    for (const telling of [row({ note: 'sec_bo', person: 'npc_bo', out: 'told' }), row({ event: 'ev_x', out: 'told' })]) assert.deepEqual([17, 16].map(turn => due({ rows: [{ ...telling, turn }] }).length), [0, 1]);
    assert.deepEqual(due({ rows: [row({ note: 'sec_bo', person: 'npc_bo', out: null, turn: 18 })], told: (who, note) => note === 'sec_bo' }), [], 'told by the scan after the reply');
    assert.deepEqual(signsDue({ people: () => assert.fail('not asked'), rows: [row({ out: 'told', turn: 18 })], signs: {}, turn: 20, told: () => false }), []);
});

test('ask waits three replies after a sign, for a secret as for news', () => {
    const ask = (turn, extra = {}) => pickAsk({ people: [person('ann')], rows: [], turn, day: 5, told: () => false, signs: { sec_bo: 10 }, ...extra });
    assert.deepEqual([11, 12, 13].map(turn => ask(turn).why), ['wait', 'wait', 'wait']);
    assert.equal(ask(14).person, 'npc_ann');
    assert.equal(ask(13, { people: [], news: () => assert.fail('not asked') }).why, 'wait');
});

test('the line in the words agreed; a pack with no sign at all is known as such', () => {
    assert.equal(signLine('Ann hums as she works'), 'Ann hums as she works. Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight.');
    assert.match(signLine('Ann hums.'), /^Ann hums\. Show/);
    const packs = secrets => () => [{ id: 'ann' }, { id: 'bo', secrets }];
    assert.deepEqual([anySign(packs([{ id: 'a' }])), anySign(packs([{ id: 'a', sign: 'Bo hums as he works.' }])), anySign(() => null), anySign(() => { throw new Error('no packs'); })], [false, true, false, false]);
});

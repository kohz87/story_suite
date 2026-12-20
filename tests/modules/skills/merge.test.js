// `skills.apply` with `merge: [{ from, into }]`: the reader says two skills are one. Same rank: the practice adds up to 99 of the rank, as a step the replay
// clamps; different ranks: the higher is kept; the old name goes first among the names the skill was called; all or none with the rest of the write; deleting
// replies before the merge leaves the rank bounds, and the rebuild equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';

const row = (host, name) => host.sdk.query('skills.skill', { name });
const total = (host, name) => { const found = row(host, name); return found.rank * 100 + found.progress; };
const names = host => host.sdk.query('skills.list', {}).map(each => each.name).sort();
let n = 0;
const write = () => `wr_merge${String(++n).padStart(3, '0')}`;
const apply = (host, payload) => host.sdk.command('skills.apply', { write: write(), ...payload }, { cause: 'ui' });
const make = async (host, rows) => { const made = await apply(host, { skills: rows }); assert.equal(made.ok, true, made.message); };
const join = (host, from, into) => ({ from: row(host, from).id, into: row(host, into).id });

test('60 and 40 make 99, and the old name is the new one\'s former name', async t => {
    const { host, live } = await begin(t);
    await make(host, [{ name: 'Animal handling', progress: 60 }, { name: 'Riding', progress: 40 }]);
    const done = await apply(host, { merge: [join(host, 'Riding', 'Animal handling')] });
    assert.equal(done.ok, true, done.message);
    assert.equal(done.receipt.data.edit, true, 'a deleted reply that held the merge says so');
    assert.deepEqual(names(host), ['Animal handling', 'Archery']);
    assert.equal(total(host, 'Animal handling'), 99);
    assert.deepEqual(host.head().domains.skills.skills[row(host, 'Animal handling').id].was, ['Riding']);
    assert.equal(row(host, 'Riding').name, 'Animal handling', 'a check by the old name finds it');
    live('merge');
});

test('different ranks keep the higher, whichever way the merge goes', async t => {
    const { host, live } = await begin(t);
    await make(host, [{ name: 'Swords', rank: 'Adept', progress: 30 }, { name: 'Blades', rank: 'Novice', progress: 90 }, { name: 'Knives', rank: 'Master', progress: 5 }]);
    assert.equal((await apply(host, { merge: [join(host, 'Blades', 'Swords')] })).ok, true);
    assert.equal(total(host, 'Swords'), 230);
    assert.equal((await apply(host, { merge: [join(host, 'Swords', 'Knives')] })).ok, true);
    assert.equal(total(host, 'Knives'), 405);
    assert.deepEqual(host.head().domains.skills.skills[row(host, 'Knives').id].was, ['Swords', 'Blades']);
    live('ranks');
    const other = await begin(t);
    await make(other.host, [{ name: 'Blades', rank: 'Novice', progress: 90 }, { name: 'Swords', rank: 'Adept', progress: 30 }]);
    assert.equal((await apply(other.host, { merge: [join(other.host, 'Swords', 'Blades')] })).ok, true);
    assert.equal(total(other.host, 'Blades'), 230, 'the higher rank carries over into the skill that stays');
    other.live('ranks, up');
});

test('several rows merge into one, with a rank edit and a removal in the same write, all or none', async t => {
    const { host, live } = await begin(t);
    await make(host, [{ name: 'Animal handling', progress: 20 }, { name: 'Riding', progress: 30 }, { name: 'Horsemanship', progress: 25 }, { name: 'Fishing' }]);
    const bad = await apply(host, { remove: [row(host, 'Fishing').id], merge: [join(host, 'Riding', 'Animal handling'), { from: row(host, 'Animal handling').id, into: 'sk_zzzzzzzz' }] });
    assert.equal(bad.ok, false);
    assert.deepEqual(names(host), ['Animal handling', 'Archery', 'Fishing', 'Horsemanship', 'Riding'], 'nothing was written');
    const done = await apply(host, { remove: [row(host, 'Fishing').id], merge: [join(host, 'Riding', 'Animal handling'), join(host, 'Horsemanship', 'Animal handling')] });
    assert.equal(done.ok, true, done.message);
    assert.deepEqual(names(host), ['Animal handling', 'Archery']);
    assert.equal(total(host, 'Animal handling'), 75);
    assert.deepEqual(host.head().domains.skills.skills[row(host, 'Animal handling').id].was, ['Horsemanship', 'Riding']);
    const self = await apply(host, { merge: [{ from: row(host, 'Archery').id, into: row(host, 'Archery').id }] });
    assert.equal(self.ok, false);
    live('several');
});

test('deleting an earlier reply never lets a merged skill pass its rank, a retry is the same write, and the rebuild equals live', async t => {
    const { host, live } = await begin(t);
    await make(host, [{ name: 'Animal handling', progress: 50 }, { name: 'Riding', progress: 90 }]);
    await host.send('Ride.', reply('You ride.', '? check Animal handling — the trail | dc: fair'));
    const practised = host.ctx.chat.length - 1;
    await host.send('After.', 'You rest.');
    const before = total(host, 'Animal handling');
    const payload = { write: 'wr_merge900', merge: [join(host, 'Riding', 'Animal handling')] };
    assert.equal((await host.sdk.command('skills.apply', payload, { cause: 'ui' })).ok, true);
    assert.equal(total(host, 'Animal handling'), 99, `${before} and 90 make 99`);
    assert.equal((await host.sdk.command('skills.apply', payload, { cause: 'ui' })).ok, true, 'the same write again changes nothing');
    assert.equal(total(host, 'Animal handling'), 99);
    live('merged');
    await host.st.deleteMessage(practised);
    assert.equal(total(host, 'Animal handling'), 99, 'the whole 90 of Riding still lands on the lower base, within the rank');
    assert.deepEqual(names(host), ['Animal handling', 'Archery'], 'the merged skill stays gone');
    live('delete the practice before the merge');
    const lost = host.st.notices.length;
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.match(JSON.stringify(host.st.notices.slice(lost)), /Deleting that also undid/);
    assert.deepEqual(names(host), ['Animal handling', 'Archery', 'Riding'], 'deleting the reply the merge stands on takes the merge back, and says so');
    live('delete the merge');
});

test('a write that sets the practice of the skill it merges into, and a roll by the old name afterwards, go to the one skill', async t => {
    const { host, live } = await begin(t);
    await make(host, [{ name: 'Animal handling', progress: 20 }, { name: 'Riding', rank: 'Apprentice', progress: 40 }]);
    const done = await apply(host, { skills: [{ id: row(host, 'Animal handling').id, rank: 'Apprentice', progress: 50 }], merge: [join(host, 'Riding', 'Animal handling')] });
    assert.equal(done.ok, true, done.message);
    assert.equal(total(host, 'Animal handling'), 190, 'the practice the write set (an Apprentice at 50) is the base, and Riding\'s 40 of the same rank is added to it');
    live('set and merged');
    const before = total(host, 'Animal handling');
    await host.send('Ride.', reply('You ride.', '? check Riding — the trail | dc: fair'));
    assert.deepEqual(names(host), ['Animal handling', 'Archery'], 'no new Riding');
    assert.ok(total(host, 'Animal handling') > before, 'the roll practised Animal handling');
    live('roll by the old name');
});

// Safe Remove: a skill the reader removed in an Edit stays removed (and the skill added in the same Edit stays) when the reply that practised
// or taught the removed skill is deleted; and deleting the reply an Edit stands on says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';

const names = host => host.sdk.query('skills.list', {}).map(row => row.name).sort();
const idOf = (host, name) => host.sdk.query('skills.skill', { name }).id;
const edit = async (host, write, payload) => {
    const made = await host.sdk.command('skills.apply', { write, ...payload }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    return made;
};

test('a removed skill stays removed, and the one added with it stays, when its earlier practice is deleted', async t => {
    const { host, live } = await begin(t);
    await host.send('One.', reply('You draw.', '? check Archery — the first mark | dc: fair'));
    const practised = host.ctx.chat.length - 1;
    await host.send('Two.', 'Quiet.');
    await edit(host, 'wr_edit0001', { remove: [idOf(host, 'Archery')], skills: [{ name: 'Lockpicking', rank: 'Novice', fresh: true }] });
    assert.deepEqual(names(host), ['Lockpicking']);
    await host.st.deleteMessage(practised);
    assert.deepEqual(names(host), ['Lockpicking']);
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    live('delete the practice of a removed skill');
});

test('a removed skill stays removed when the reply that taught it is deleted', async t => {
    const { host, live } = await begin(t);
    await host.send('Teach me.', reply('She shows you.', '+ skill Fishing | cost: free'));
    const taught = host.ctx.chat.length - 1;
    await host.send('Two.', 'Quiet.');
    await edit(host, 'wr_edit0002', { remove: [idOf(host, 'Fishing')], skills: [{ name: 'Lockpicking', rank: 'Novice', fresh: true }] });
    assert.deepEqual(names(host), ['Archery', 'Lockpicking']);
    await host.st.deleteMessage(taught - 1);
    await host.st.deleteMessage(taught - 1);
    assert.deepEqual(names(host), ['Archery', 'Lockpicking']);
    live('delete the teaching reply of a removed skill');
});

test('deleting the reply an Edit stands on says so', async t => {
    const { host } = await begin(t);
    await host.send('One.', 'Quiet.');
    const at = host.ctx.chat.length - 1;
    await edit(host, 'wr_edit0003', { remove: [idOf(host, 'Archery')] });
    await host.send('Two.', 'Quiet.');
    await host.send('Three.', 'Quiet.');
    const before = host.st.notices.length;
    await host.st.deleteMessage(at);
    assert.match(JSON.stringify(host.st.notices.slice(before)), /undid a change you made yourself/);
});

test('opening Edit stores only the name: deleting its reply later tells the reader nothing', async t => {
    const { host } = await begin(t);
    await host.send('One.', 'Quiet.');
    const made = await edit(host, 'wr_name0001', { reader: 'Someone Else' });
    assert.equal(made.receipt?.data?.edit, undefined);
    const last = host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type === 'skills.apply').at(-1);
    assert.equal(last.data.edit, undefined);
    await edit(host, 'wr_name0002', { skills: [{ name: 'Lockpicking', rank: 'Novice', fresh: true }] });
    assert.equal(host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type === 'skills.apply').at(-1).data.edit, true);
});

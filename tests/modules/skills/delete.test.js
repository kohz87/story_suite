// Middle deletes: deleting an earlier reply takes exactly its own practice away, a later check of a skill whose teaching reply is gone still
// stands, and a companion's practice stays on the ability it was made on after an earlier change to their list is deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, checks, reply, sai, skills } from './host-setup.js';

const points = row => row.rank * 100 + row.progress;
const archery = host => host.sdk.query('skills.skill', { name: 'Archery' });

test('deleting an earlier practising reply takes its gain away and keeps the later one', async t => {
    const { host, live } = await begin(t);
    const start = points(archery(host));
    await host.send('One.', reply('You draw.', '? check Archery — the first mark | dc: fair'));
    const first = host.ctx.chat.length - 1;
    const one = points(archery(host)) - start;
    await host.send('Two.', reply('You draw again.', '? check Archery — the second mark | dc: fair'));
    const both = points(archery(host)) - start;
    assert.ok(one > 0 && both > one);
    await host.st.deleteMessage(first);
    assert.equal(points(archery(host)) - start, both - one);
    live('delete the earlier practice');
});

test('deleting the reply that taught a skill leaves the later check standing and the state sound', async t => {
    const { host, live } = await begin(t);
    await host.send('Teach me.', reply('She shows you.', '+ skill Lockpicking | cost: free'));
    const taught = host.ctx.chat.length - 1;
    await host.send('I try.', reply('You kneel.', '? check Lockpicking — the chest'));
    await host.st.deleteMessage(taught - 1);
    await host.st.deleteMessage(taught - 1);
    assert.equal(host.sdk.query('skills.skill', { name: 'Lockpicking' }), null);
    assert.equal(checks(host).length, 1, 'the later check is still there');
    assert.deepEqual(Object.keys(skills(host)), ['Archery']);
    live('delete the teaching reply');
});

test("a companion's practice stays on its ability when an earlier change to their list is deleted", async t => {
    const { host, live, setAbilities } = await begin(t);
    await host.send('Meet.', 'Sai waves.');
    const edited = host.ctx.chat.length - 1;
    await setAbilities([{ name: 'Cooking', description: '' }, { name: 'Lightning', description: 'calls it down', rank: 1 }]);
    await host.send('Strike.', reply('Sai raises a hand.', '? check Lightning — the gate | who: Sai'));
    const gained = sai(host).progress;
    assert.ok(gained > 0);
    await host.st.deleteMessage(edited);
    assert.equal(sai(host).progress, gained);
    assert.equal(host.sdk.query('people.skill', { id: 'npc_sai', name: 'Cooking' })?.progress ?? 0, 0);
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    live('delete the earlier list change');
});

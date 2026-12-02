// A clamped step is replay-exact on the real host: a heal that took more than the wounds held, then a hit, keeps the hit when the first reply is
// deleted or swiped away, for the reader and for a companion, and the rebuild equals the live state at every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';

const you = host => host.sdk.query('skills.condition', {}).wounds.stage;
const them = host => host.sdk.query('people.condition', { id: 'npc_sai' }).wounds.stage;
const last = host => host.ctx.chat.length - 1;
const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);

async function tell(host, who) {
    await host.send('One.', reply('A blade.', `~ hit ${who} | steps: 3 | why: a blade`));
    const first = last(host);
    await host.send('Two.', reply('A bandage.', `~ heal ${who} | steps: 5`));
    await host.send('Three.', reply('A stone.', `~ hit ${who} | steps: 2 | why: a stone`));
    return first;
}

for (const [name, who, read] of [['the reader', 'you', you], ['a companion', 'Sai', them]]) {
    test(`${name}: a middle delete after a clamped heal keeps the later hit in full`, async t => {
        const { host, live } = await begin(t);
        const first = await tell(host, who);
        assert.equal(read(host), 2);
        live('hit, heal past zero, hit');
        await host.st.deleteMessage(first);
        assert.equal(read(host), 2, 'the heal finds nothing to heal, the hit lands in full');
        quiet(host);
        live('the first hit deleted');
    });

    test(`${name}: a swipe of the heal takes only its own steps, and swiping back clamps again`, async t => {
        const { host, live } = await begin(t);
        await host.send('One.', reply('A blade.', `~ hit ${who} | steps: 3 | why: a blade`));
        await host.send('Two.', reply('A bandage.', `~ heal ${who} | steps: 5`));
        const at = last(host);
        assert.equal(read(host), 0);
        await host.swipe(reply('A thin cloth.', `~ heal ${who} | steps: 1`));
        assert.equal(read(host), 2);
        live('swiped the heal');
        await host.st.swipeTo(at, 0);
        assert.equal(read(host), 0, 'swiped back: the heal clamps at Unhurt again');
        live('swiped back');
        quiet(host);
    });
}

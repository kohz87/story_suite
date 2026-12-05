// `~ practice` on the real host (owner, 2 Dec): practice from use without a roll, weighed by rank, once per skill per reply, nothing more after a
// check of the same reply, and the same after a swipe, a Re-read, a reload and a delete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, skills } from './host-setup.js';

test('a practice line grows the skill by its gain weighed by rank, once per reply, and replay == live', async t => {
    const { host, live } = await begin(t);
    // Archery is Adept (weight 90%) in the setup.
    await host.send('I feel the wind.', reply('The air answers.', '~ practice Archery — read the crosswind under pressure | gain: 1', '~ practice Archery — again | gain: 3'));
    const problems = host.turn.problems().filter(problem => !problem.quiet);
    assert.equal(problems.length, 1, 'the second line of the same reply is refused');
    assert.match(problems[0].message, /already grew in this reply/);
    assert.deepEqual(skills(host), { Archery: ['Adept', 9] }, '10 points weighted 90%');
    live('practice');

    await host.send('Again.', reply('A real lesson.', '? check Archery — the far mark | dc: easy', '~ practice Archery — after the roll | gain: 2'));
    assert.equal(host.turn.problems().filter(problem => !problem.quiet && /already grew/.test(problem.message)).length >= 1, true, 'a check of the reply already practised it');
    live('after a check');

    const at = host.ctx.chat.findIndex(message => String(message.mes).includes('read the crosswind'));
    const kept = skills(host);
    await host.store.flush();
    const head = JSON.stringify(host.head()), meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), head, 'reload == live');
    await host.st.deleteMessage(at);
    assert.ok(skills(host).Archery[1] < kept.Archery[1], 'a deleted reply takes its practice');
    live('delete');
});

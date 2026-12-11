// `~ practice … | who: Name` and `~ train … | who: Name` (rule mark skillsPass): a person travelling with the reader practises their own ability,
// once a reply, counted so a deleted reply takes only its own; without the mark the line is the reader's, as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, sai, skills } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';
import { peopleSkillLines } from '../../../modules/people/domain/skill-lines.js';

async function party(t, { withYou = true } = {}) {
    const world = await begin(t);
    const { host } = world;
    const head = await host.sdk.timeline.head({});
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', withYou, abilities: [{ name: 'Lightning', description: 'calls it down', rank: 1 }] } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    return world;
}
const problems = host => host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message);
const told = (host, type) => host.store.receipts().map(item => item.receipt).filter(item => item.type === type).map(item => item.summary);

test('a practice line naming a companion grows their ability by its gain, once a reply, and a middle delete takes only its own', async t => {
    const { host, live } = await party(t);
    await host.send('1.', reply('Sai practises.', '~ practice lightning — a clean fork | gain: 2 | who: Sai', '~ practice Lightning — again | who: Sai'));
    const first = host.ctx.chat.length - 1;
    assert.equal(sai(host).progress, 20);
    assert.deepEqual(skills(host), { Archery: ['Adept', 0] }, 'not the reader\'s');
    assert.equal(problems(host).filter(message => /Sai: Lightning already grew in this reply/u.test(message)).length, 1);
    assert.ok(told(host, 'capture.practice').includes('Sai: Lightning practised: +20.'), JSON.stringify(told(host, 'capture.practice')));
    await host.send('2.', reply('More.', '~ practice Lightning — a breakthrough | gain: 3 | who: Sai', '~ practice Archery — mine | who: you'));
    assert.equal(sai(host).progress, 50);
    assert.equal(skills(host).Archery[1], 9, 'who: you is the reader\'s own line');
    live('practised');
    await host.st.deleteMessage(first);
    assert.equal(sai(host).progress, 30);
    live('deleted');
});

test('after a check of the same reply a practice line adds nothing more for that person\'s ability', async t => {
    const { host } = await party(t);
    await host.send('1.', reply('Sai calls it.', '? check Lightning — the gate | who: Sai | dc: fair', '~ practice Lightning — the same beat | who: Sai'));
    assert.equal(problems(host).filter(message => /already grew/u.test(message)).length, 1);
});

test('training a companion counts sessions up to the days moved, once a reply; over 60 sessions count, never refused', async t => {
    const { host, live } = await party(t);
    await host.send('1.', reply('Days.', '~ train Lightning | sessions: 5 | who: Sai', '~ train Lightning | sessions: 2 | who: Sai'));
    assert.equal(sai(host).progress, 1, 'no days passed: one session');
    assert.equal(problems(host).filter(message => /already trained/u.test(message)).length, 1);
    assert.ok(told(host, 'capture.train').includes('Sai: Lightning trained: +1.'));
    await host.send('2.', reply('Days.', '~ train Lightning | sessions: 61 | who: Sai'));
    assert.ok(!problems(host).some(message => /sessions is a whole number/u.test(message)), JSON.stringify(problems(host)));
    assert.equal(sai(host).progress, 2, 'still no days passed: one more session');
    live('trained');
});

test('an ability they do not have, someone not travelling, and a name nobody has are problems; nothing changes', async t => {
    const { host } = await party(t);
    await host.send('1.', reply('Hm.', '~ practice Flying — up | who: Sai', '~ practice Archery — theirs? | who: Brannoc'));
    assert.ok(problems(host).includes('Sai has no ability Flying; not used.') || problems(host).some(message => message.includes('Sai has no ability Flying; not used.')), JSON.stringify(problems(host)));
    assert.ok(problems(host).some(message => /Brannoc/u.test(message)));
    assert.deepEqual([sai(host).progress, skills(host).Archery[1]], [0, 0]);
    const away = await party(t, { withYou: false });
    await away.host.send('1.', reply('Hm.', '~ practice Lightning — far off | who: Sai'));
    assert.ok(problems(away.host).some(message => message.includes('Sai is not travelling with you; not used.')), JSON.stringify(problems(away.host)));
    assert.equal(sai(away.host).progress, 0);
});

test('without the mark, who: is not read: the line is the reader\'s, live and on Re-read', async t => {
    const { host, live } = await party(t);
    const restore = unmarked(host, 'skillsPass');
    await host.send('1.', reply('Draw.', '~ practice Archery — a mark | who: Sai'));
    restore();
    assert.deepEqual([skills(host).Archery[1], sai(host).progress], [4, 0], 'the reader\'s, 5 points weighted 80%');
    const before = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head()), before, 'Re-read == live');
    live('unmarked');
});

test('a companion line with no reply to count it on says so, not that the ability already grew', () => {
    const ctx = { caller: 'skills', reply: { sid: null }, read: () => ({ npcs: { npc_sai: { name: 'Sai', abilities: [{ name: 'Lightning' }] } } }), claim: () => true, fail: (code, message) => { throw new Error(message); } };
    const commands = peopleSkillLines('people');
    for (const [command, more] of [['people.use', { gain: 1 }], ['people.train', { sessions: 1 }]]) {
        assert.throws(() => commands[command].handler(ctx, { id: 'npc_sai', skill: 'Lightning', ...more }), /^Error: There is no reply to count this practice on; not used\.$/u);
    }
});

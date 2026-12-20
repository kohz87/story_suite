// The rule mark oneSkill (owner, 20 Dec): a `+ skill` line by a name a held skill had before (renamed or merged) is refused like one by its present name, and
// `+ skill X | who: Someone` for anyone but the reader teaches the reader nothing; a reply made without the mark reads both lines as it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const names = host => host.sdk.query('skills.list', {}).map(each => each.name).sort();
const problems = host => host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message).join('\n');
const merged = async host => {
    const made = await host.sdk.command('skills.apply', { write: 'wr_one00001', skills: [{ name: 'Animal handling' }, { name: 'Riding' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    const id = name => host.sdk.query('skills.skill', { name }).id;
    const done = await host.sdk.command('skills.apply', { write: 'wr_one00002', merge: [{ from: id('Riding'), into: id('Animal handling') }] }, { cause: 'ui' });
    assert.equal(done.ok, true, done.message);
};

test('a + skill line by a former name of a held skill is refused, and a new name is taught', async t => {
    const { host, live } = await begin(t);
    await merged(host);
    await host.send('Ride.', reply('She shows you.', '+ skill Riding | cost: free', '+ skill Animal handling', '+ skill Fishing'));
    assert.deepEqual(names(host), ['Animal handling', 'Archery', 'Fishing']);
    assert.match(problems(host), /already has Animal handling \(once Riding\)/);
    live('former name');
    const state = JSON.stringify(host.head().domains);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), state, 'Re-read == live');
});

test('+ skill for someone else never teaches the reader; for the reader\'s own name it does', async t => {
    const { host, live } = await begin(t);
    await host.send('Teach.', reply('They show you.', '+ skill Throwing | who: Sai', '+ skill Fishing | who: you', '+ skill Cooking | who: Nobody Atall', '+ skill Knots | who: me'));
    assert.deepEqual(names(host), ['Archery', 'Fishing', 'Knots']);
    assert.match(problems(host), /Throwing is for Sai, not for you/);
    assert.match(problems(host), /Cooking is for Nobody Atall/);
    live('who');
});

test('a reply made without the mark reads both lines as before', async t => {
    const { host, live } = await begin(t);
    await merged(host);
    const restore = unmarked(host, 'oneSkill');
    await host.send('Ride.', reply('She shows you.', '+ skill Riding | cost: free', '+ skill Throwing | who: Sai'));
    restore();
    assert.deepEqual(names(host), ['Animal handling', 'Archery', 'Riding', 'Throwing']);
    live('unmarked');
});

// The rule mark sharedTraining (owner, 20 Dec): one time skip pays at most 60 training points in all per person. A `~ train` line pays at most floor(60 / n),
// at least 1, n being the different skills of that person the reply trains, the same for every line whatever their order; the reader and a companion each
// have their own 60; a short skip pays as before; a reply made without the mark pays each line up to 60. Every reply here is made without the later mark
// trainMonths (train-months.test.js), as a reply of 20 or 21 Dec was: these are the numbers it must keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';
import { createModule } from '../../../modules/director/module.js';
import { unmarked } from './skills-pass-helpers.js';

const POINTS = { Novice: 0, Apprentice: 100, Adept: 200 };
const points = (host, name) => { const row = host.sdk.query('skills.list', {}).find(each => each.name === name); return POINTS[row.rankName] + row.progress; };
const abilityPoints = (host, name) => { const row = host.sdk.query('people.skill', { id: 'npc_sai', name }); return row.rank * 100 + row.progress; };
const problems = host => host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message).join('\n');
const NAMES = ['Archery', 'Stealth', 'Lockpicking', 'Tracking'];

async function start(t) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const made = await begin(t, [director]);
    sdk = made.host.sdk;
    unmarked(made.host, 'trainMonths');
    await made.host.send('Begin.', reply('The yard is dark.', '~ time June 2, 1200, 08:00 am'));
    const skills = NAMES.slice(1).map(name => ({ name, rank: 'Novice' }));
    assert.equal((await sdk.command('skills.apply', { write: 'wr_train001', skills }, { cause: 'ui' })).ok, true);
    return made;
}
const lines = (names, sessions) => names.map(name => `~ train ${name} | sessions: ${sessions}`);
const gains = (host, before) => Object.fromEntries(Object.keys(before).map(name => [name, points(host, name) - before[name]]));
const standing = (host, names) => Object.fromEntries(names.map(name => [name, points(host, name)]));

test('three skills of one skip share its 60: 20 each; order does not matter; a repeat and a stranger count for nothing', async t => {
    const { host, live } = await start(t);
    const before = standing(host, NAMES.slice(1));
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', ...lines(['Tracking', 'Stealth', 'Lockpicking'], 40)));
    assert.deepEqual(gains(host, before), { Stealth: 20, Lockpicking: 20, Tracking: 20 });
    live('shared');
    const mid = standing(host, NAMES.slice(1));
    // (Stealth twice and a skill nobody has: n is 2, so each pays 30; the second Stealth line is refused as before)
    await host.send('More.', reply('Weeks pass.', '~ time Aug 21, 1200, 08:00 am', '~ train Nothing | sessions: 40', ...lines(['Stealth', 'Stealth', 'Tracking'], 40)));
    assert.deepEqual(gains(host, mid), { Stealth: 30, Lockpicking: 0, Tracking: 30 });
    assert.match(problems(host), /Stealth was already trained in this reply/);
    live('repeat and stranger');
});

test('a short skip pays as before, a long one never more than 60 in all, and at least 1 a line', async t => {
    const { host } = await start(t);
    const before = standing(host, NAMES.slice(1));
    await host.send('Days.', reply('Days pass.', '~ time June 5, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking'], 3)));
    assert.deepEqual(gains(host, before), { Stealth: 3, Lockpicking: 3, Tracking: 0 });
    const mid = standing(host, NAMES.slice(1));
    await host.send('Year.', reply('A year.', '~ time June 5, 1201, 08:00 am', ...lines(NAMES.slice(1), 400)));
    const total = Object.values(gains(host, mid)).reduce((sum, gained) => sum + gained, 0);
    assert.equal(total, 60);
});

test('a reply made without the mark pays every line up to 60, and a Re-read of each reply equals live', async t => {
    const { host, live } = await start(t);
    const before = standing(host, NAMES.slice(1));
    const restore = unmarked(host, 'sharedTraining');
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking', 'Tracking'], 40)));
    restore();
    assert.deepEqual(gains(host, before), { Stealth: 30, Lockpicking: 30, Tracking: 30 });
    const mid = standing(host, NAMES.slice(1));
    await host.send('Weeks.', reply('Weeks pass.', '~ time Aug 21, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking'], 40)));
    assert.deepEqual(gains(host, mid), { Stealth: 30, Lockpicking: 30, Tracking: 0 });
    const state = JSON.stringify(host.head().domains);
    for (const at of [host.ctx.chat.length - 3, host.ctx.chat.length - 1]) assert.equal((await host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), state, 'Re-read == live');
    live('unmarked then marked');
});

test('deleting an earlier reply and the skip itself leave the shared pay as it is', async t => {
    const { host, live } = await start(t);
    await host.send('One.', 'Quiet.');
    const quiet = host.ctx.chat.length - 1;
    const before = standing(host, NAMES.slice(1));
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking', 'Tracking'], 40)));
    await host.st.deleteMessage(quiet);
    assert.deepEqual(gains(host, before), { Stealth: 20, Lockpicking: 20, Tracking: 20 });
    live('delete before');
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.deepEqual(gains(host, before), { Stealth: 0, Lockpicking: 0, Tracking: 0 });
    live('delete the skip');
});

test('a companion has a 60 of their own, apart from the reader\'s', async t => {
    const { host, live } = await start(t);
    const head = await host.sdk.timeline.head({});
    const abilities = [{ name: 'Lightning', description: 'calls it down', rank: 1 }, { name: 'Singing', description: '' }, { name: 'Cooking', description: '' }];
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', withYou: true, abilities } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    const before = standing(host, ['Stealth']);
    const spark = abilityPoints(host, 'Lightning');
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', '~ train Stealth | sessions: 40',
        '~ train Lightning | sessions: 40 | who: Sai', '~ train Singing | sessions: 40 | who: Sai', '~ train Cooking | sessions: 40 | who: Sai', '~ train Dancing | sessions: 40 | who: Sai'));
    assert.deepEqual(gains(host, before), { Stealth: 30 }, 'the reader trains one skill: all it can (the clock moved 30 days)');
    assert.equal(abilityPoints(host, 'Singing'), 20);
    assert.equal(abilityPoints(host, 'Cooking'), 20);
    assert.ok(abilityPoints(host, 'Lightning') - spark <= 20 && abilityPoints(host, 'Lightning') - spark > 0);
    live('companion');
});

test('a Continue that adds train lines counts them among themselves (a 60 of its own); a Re-read pays the whole reply together', async t => {
    const { host, live } = await start(t);
    const before = standing(host, NAMES.slice(1));
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', '~ train Stealth | sessions: 40'));
    assert.deepEqual(gains(host, before), { Stealth: 30, Lockpicking: 0, Tracking: 0 });
    await host.cont('\nMore weeks.\n\n<Changes>\n~ train Lockpicking | sessions: 40\n~ train Tracking | sessions: 40\n</Changes>');
    assert.deepEqual(gains(host, before), { Stealth: 30, Lockpicking: 30, Tracking: 30 });
    live('continue');
    // (the one case where a Re-read is not live: it reads the reply as one block, three skills, 20 each, which is the rule's own answer for that reply)
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(gains(host, before), { Stealth: 20, Lockpicking: 20, Tracking: 20 });
    live('continue, read again');
});

test('a swipe pays as a fresh reply; a companion\'s ability trained by a name it had before counts as that ability', async t => {
    const { host, live } = await start(t);
    const write = async abilities => assert.equal((await host.sdk.command('people.write', { v: 1, source: (({ sid, swipeKey }) => ({ sid, swipeKey }))((await host.sdk.timeline.head({})).source), view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', withYou: true, abilities } } } }, { cause: 'ui' })).ok, true);
    await write([{ name: 'Spark jolt', description: 'a crack of lightning' }]);
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', '~ train Spark jolt | sessions: 40 | who: Sai'));
    assert.equal(abilityPoints(host, 'Spark jolt'), 30);
    await write([{ name: 'Lightning-Manipulation', description: 'a spark and a jolt arc from her' }, { name: 'Singing', description: '' }, { name: 'Cooking', description: '' }]);
    const sparked = abilityPoints(host, 'Lightning-Manipulation');
    await host.send('Weeks.', reply('Weeks pass.', '~ time Aug 21, 1200, 08:00 am', '~ train Spark jolt | sessions: 40 | who: Sai', '~ train Singing | sessions: 40 | who: Sai', '~ train Cooking | sessions: 40 | who: Sai'));
    assert.equal(abilityPoints(host, 'Singing'), 20, 'the old name is the renamed ability: three abilities, 20 each');
    assert.equal(abilityPoints(host, 'Lightning-Manipulation') - sparked, 20);
    live('former name');
    const before = standing(host, NAMES.slice(1));
    await host.send('Weeks.', reply('Weeks pass.', '~ time Sep 30, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking'], 40)));
    await host.swipe(reply('Weeks pass.', '~ time Sep 30, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking', 'Tracking'], 40)));
    assert.deepEqual(gains(host, before), { Stealth: 20, Lockpicking: 20, Tracking: 20 });
    live('swipe');
});

test('a block cut off in the middle of a line and finished by a Continue: live pays the part after the cut on its own, a Re-read pays the block together', async t => {
    const { host, live } = await start(t);
    const before = standing(host, NAMES.slice(1));
    await host.send('Weeks.', '<Changes>\n~ time July 12, 1200, 08:00 am\n~ train Stealth | sessions: 40\n~ train Lockpicking | sessions: 40\n~ train Trac');
    await host.cont('king | sessions: 40\n</Changes>');
    // (known limit: the first capture cannot know the line that arrives after the cut, so live pays 30, 30 and 30 = 90 for one person; a Re-read reads the whole block: 20 each)
    assert.deepEqual(gains(host, before), { Stealth: 30, Lockpicking: 30, Tracking: 30 });
    live('cut off, continued');
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(gains(host, before), { Stealth: 20, Lockpicking: 20, Tracking: 20 });
    live('cut off, read again');
});

test('the stored reply carries no share: it is worked out again, not kept', async t => {
    const { host } = await start(t);
    await host.send('Weeks.', reply('Weeks pass.', '~ time July 12, 1200, 08:00 am', ...lines(['Stealth', 'Lockpicking'], 40)));
    assert.doesNotMatch(JSON.stringify(host.ctx.chat.at(-1)), /"share"/u);
});

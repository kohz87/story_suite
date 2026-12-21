// The rule mark `skillsPass` on the real host (owner, 5 Dec): Strain follows the check's difficulty, not the skill's cost tag; the new check numbers
// apply; and a reply without the mark rolls, strains and practises as before. A roll's practice is on its receipt's data and in its Rolls, never in its summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { added, begin, checks, reply, sai, skills } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const strain = host => host.sdk.query('skills.condition', {}).strain.stage;
const them = host => host.sdk.query('people.condition', { id: 'npc_sai' }).strain.stage;
const rolled = host => host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.check');
const free = host => host.sdk.command('skills.apply', { write: 'wr_free0001', skills: [{ name: 'Climbing' }] }, { cause: 'ui' });
const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);

// (rule mark rankTasks: Strain stays by the number, from 16 one step and from 18 two: expert 14 none, master 17 one, grandmaster 20 two)
test('under the mark the difficulty sets the Strain, whatever the skill\'s cost: below hard none, hard one step, very hard two', async t => {
    const { host, live } = await begin(t);
    assert.equal((await free(host)).ok, true);
    await host.send('1.', reply('Draw.', '? check Archery — a straining skill, an ordinary try | dc: 15'));
    assert.equal(strain(host), 0);
    await host.send('2.', reply('Up.', '? check Climbing — a free skill | dc: master'));
    assert.equal(strain(host), 1);
    await host.send('3.', reply('Rest.', '~ rest you | kind: night'));
    await host.send('4.', reply('Up.', '? check Climbing — the overhang | dc: grandmaster'));
    assert.equal(strain(host), 2);
    await host.send('5.', reply('Call.', '? check Lightning — the gate | who: Sai | dc: near impossible'));
    assert.equal(them(host), 2, 'a companion\'s ability with no cost strains the same way');
    await host.send('6.', reply('Call.', '? check Lightning — a spark | who: Sai | dc: fair'));
    assert.equal(them(host), 2);
    quiet(host);
    live('strain by difficulty');
});

test('at Spent only a try that strains is harder', async t => {
    const { host, live } = await begin(t);
    for (const n of [1, 2]) await host.send(`${n}.`, reply('Draw.', `? check Archery — mark ${n} | dc: grandmaster`));
    assert.equal(strain(host), 3);
    const spent = () => added(checks(host).at(-1)).filter(([reason]) => reason === 'Spent');
    await host.send('3.', reply('Draw.', '? check Archery — an ordinary mark | dc: adept'));
    assert.deepEqual(spent(), []);
    await host.send('4.', reply('Draw.', '? check Archery — a hard mark | dc: master'));
    assert.deepEqual(spent(), [['Spent', -2]]);
    live('Spent');
});

test('a reply without the mark strains by the skill\'s cost and reads the old numbers, live and on Re-read', async t => {
    const { host, live } = await begin(t);
    assert.equal((await free(host)).ok, true);
    const restore = unmarked(host, 'skillsPass');
    await host.send('1.', reply('Up.', '? check Climbing — the overhang | dc: very hard', '? check Archery — no difficulty written', '? check Lightning — the gate | who: Sai'));
    restore();
    const [climb, shot, called] = checks(host);
    assert.deepEqual([called.dc, called.practice, them(host)], [15, undefined, 0], 'a companion\'s row keeps no practice, and a free ability no strain');
    assert.ok(sai(host).progress > 0);
    assert.deepEqual([climb.dc, shot.dc, added(shot)], [17, 15, [['Archery (Adept)', 4]]]);
    assert.equal(strain(host), 1, 'the free skill adds none, the straining one its step');
    const paid = row => (row.band === 'failure' ? 3 : (row.band === 'success' || row.band === 'great') && row.dc > 15 ? 10 : 5);
    assert.deepEqual([skills(host).Climbing[1], skills(host).Archery[1]], [paid(climb), Math.round(paid(shot) * 0.8)]);
    const before = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head()), before, 'Re-read == live');
    live('unmarked');
});

const rolls = host => host.sdk.query('reply.rolls', { index: host.ctx.chat.length - 1 });

test('a roll\'s practice is on its receipt\'s data and in its Rolls, the reader\'s and a companion\'s, after a reload too; no summary has it', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Draw.', '? check Archery — the mark | dc: adept', '? check Lightning — the gate | who: Sai | dc: fair'));
    const [mine, theirs] = rolled(host);
    const row = host.sdk.query('skills.skill', { name: 'Archery' });
    const told = [`Archery +${row.progress} (${row.progress}/100)`, `Sai: Lightning +${sai(host).progress} (${sai(host).progress}/100)`];
    assert.deepEqual([mine.data.aside, theirs.data.aside], told);
    assert.match(mine.summary, /^You try Archery: d20 \d+ \+6 = \d+ against 11, (a great success|success|success at a cost|a failure)\.$/u);
    assert.doesNotMatch(theirs.summary, /\/100/u);
    assert.deepEqual(rolls(host).map(item => item.note), told);
    await host.store.flush();
    const meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.deepEqual(rolls(host).map(item => item.note), told, 'reload');
    const { request } = await host.send('Go on.', 'You go on.');
    const sent = JSON.stringify(request.chat);
    assert.match(sent, /You try Archery: d20 [^.]*\./u);
    assert.doesNotMatch(sent, /(Archery|Lightning) \+\d+ \(/u);
});

test('a rank reached by a roll is told with it; no practice, nothing', async t => {
    const { host } = await begin(t);
    const set = (write, progress, rank) => host.sdk.command('skills.apply', { write, skills: [{ name: 'Archery', rank, progress }] }, { cause: 'ui' });
    assert.equal((await set('wr_set00001', 99, 'Adept')).ok, true);
    await host.send('1.', reply('Draw.', '? check Archery — the mark | dc: fair'));
    assert.match(rolled(host).at(-1).data.aside, /^Archery \+\d+ \(reaches Expert, \d+\/100\)$/u);
    assert.equal((await set('wr_set00002', 0, 'Legend')).ok, true);
    await host.send('2.', reply('Draw.', '? check Archery — again | dc: fair'));
    assert.equal(rolled(host).at(-1).data.aside, undefined);
});

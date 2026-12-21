// The rule mark rankTasks (owner, 20 Dec) on the real host: a task below the roller's rank in the skill used passes without a roll (shown as a
// success with no die, practised as a trivial success), at their rank it rolls; a contested check, a stat check and an untrained try always roll
// (a check while a fight is on: tests/modules/checks/rank-pass-roll.test.js); a companion uses their own rank; a failure at Expert rank or above names the rank and tells the narrator it was no clumsy one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, checks, reply, sai, skills } from './host-setup.js';
import { rollsOf } from '../../../ui/select/rolls.js';
import { EXPERT_FAILURE } from '../../../modules/checks/rank-pass.js';

const rolled = host => host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.check');
const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);
const rolls = host => host.sdk.query('reply.rolls', { index: host.ctx.chat.length - 1 });
const reread = async (host, label) => {
    const before = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), before, `${label}: Re-read == live`);
};

test('below the roller\'s rank a task passes without a roll; at their rank it rolls', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Draw.', '? check Archery — the near mark | dc: apprentice'));
    quiet(host);
    const [pass] = checks(host);
    assert.deepEqual([pass.unrolled, pass.die, pass.band, pass.difficulty, pass.dc, pass.parts], ['Adept', 0, 'success', 'apprentice', 8, []]);
    assert.equal(rolled(host).at(-1).summary, 'You try Archery. Adept: passes without a roll (apprentice task).');
    assert.deepEqual(skills(host).Archery, ['Adept', 1], 'practised as a trivial success (1, weighted 90%)');
    const [shown] = rollsOf(rolls(host));
    assert.deepEqual([shown.line, shown.against, shown.sum, shown.die, shown.unrolled], ['Archery · no roll · success', 'Adept · apprentice (8)', 'passes without a roll', null, true]);
    live('pass');
    await reread(host, 'pass');

    await host.send('2.', reply('Draw.', '? check Archery — the near mark | dc: easy', '? check Archery — the far mark | dc: adept'));
    quiet(host);
    // (no dc is the same try as dc: adept, so it is a reply of its own)
    await host.send('3.', reply('Draw.', '? check Archery — no dc written'));
    quiet(host);
    const [easy, own, unwritten] = checks(host).slice(-3);
    assert.deepEqual([easy.unrolled, easy.dc], ['Adept', 5], 'an older word reads as its level: easy is novice');
    for (const row of [own, unwritten]) {
        assert.equal(row.unrolled, undefined);
        assert.ok(row.die >= 1 && row.die <= 20);
        assert.deepEqual([row.dc, row.difficulty], [11, 'adept'], 'no dc written: the adept level');
    }
    assert.match(rolled(host).at(-1).summary, /^You try Archery: d20 \d+ \+6 = \d+ against 11, /u);
    live('boundary');
    await reread(host, 'boundary');
});

test('a contested check, a stat check and an untrained try always roll, at any level', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Try.', '? check Archery — outshoot her | vs: Sai | dc: novice', '? check STR — lift the cart | dc: novice', '? check Swimming — the pond | dc: novice'));
    quiet(host);
    const rows = checks(host);
    assert.equal(rows.length, 3);
    for (const row of rows) assert.ok(row.unrolled === undefined && row.die >= 1 && row.die <= 20, JSON.stringify(row));
    live('always roll');
});

test('a companion uses their own rank: Apprentice passes a novice task and rolls an apprentice one', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Call.', '? check Lightning — a spark | who: Sai | dc: novice', '? check Lightning — the gate | who: Sai | dc: apprentice'));
    quiet(host);
    const [spark, gate] = checks(host);
    assert.deepEqual([spark.who, spark.unrolled, spark.die], ['Sai', 'Apprentice', 0]);
    assert.ok(gate.unrolled === undefined && gate.die >= 1);
    assert.equal(rolled(host)[0].summary, 'Sai tries Lightning. Apprentice: passes without a roll (novice task).');
    assert.ok(sai(host).progress >= 1, 'their pass practises their ability');
    live('companion');
    await reread(host, 'companion');
});

test('a failure at Expert rank or above names the rank and tells the narrator it was no clumsy one; below Expert nothing is added', async t => {
    const { host, live, setAbilities } = await begin(t);
    await host.send('1.', reply('Draw.', '? check Archery — past the moon | dc: 40'));
    assert.match(rolled(host).at(-1).summary, /^You try Archery: d20 \d+ \+6 = \d+ against 40, a failure\.$/u, 'an Adept\'s failure');
    assert.equal((await host.sdk.command('skills.apply', { write: 'wr_set00001', skills: [{ name: 'Archery', rank: 'Expert' }] }, { cause: 'ui' })).ok, true);
    await setAbilities([{ name: 'Lightning', description: 'calls it down', rank: 4 }]);
    await host.send('2.', reply('Draw.', '? check Archery — past the sun | dc: 40', '? check Lightning — the sky itself | who: Sai | dc: 40'));
    quiet(host);
    const [mine, theirs] = rolled(host).slice(-2).map(receipt => receipt.summary);
    assert.match(mine, new RegExp(`^You try Archery \\(Expert\\): d20 \\d+ \\+8 = \\d+ against 40, a failure\\. ${EXPERT_FAILURE.replace(/[.()]/gu, '\\$&')}$`, 'u'));
    assert.match(theirs, /^Sai tries Lightning \(Master\): d20 .* a failure\. When someone of Expert rank or above fails, it is never a clumsy or beginner's mistake/u);
    const { request } = await host.send('Go on.', 'You go on.');
    assert.ok(JSON.stringify(request.chat).includes(EXPERT_FAILURE.replace(/'/gu, '\'')), 'the narrator is told');
    live('expert');
    await reread(host, 'expert');
});

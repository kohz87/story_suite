// A Re-read keeps the skill shape its check was first played with: Skills turned off afterwards does not drop the skill bonus, practice or strain,
// and a check first played with Skills off does not gain a bonus when it is on. The rebuild equals live both ways.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, skills, checks, added } from './host-setup.js';

const strain = host => host.sdk.query('skills.condition', {}).strain.stage;

test('a Re-read with Skills off keeps the check it first played with Skills on', async t => {
    const { host, live } = await begin(t);
    await host.send('Shoot.', reply('Shoot.', '? check Archery — the target'));
    const at = host.ctx.chat.length - 1;
    const before = { skills: skills(host), strain: strain(host), row: checks(host).at(-1) };
    assert.ok(added(before.row).some(([reason]) => /^Archery/.test(reason)), 'the first play had its skill part');
    host.features.set('skills.enabled', false);
    await host.turn.reread(at);
    host.features.set('skills.enabled', true);
    const after = { skills: skills(host), strain: strain(host), row: checks(host).at(-1) };
    assert.deepEqual(added(after.row), added(before.row));
    assert.equal(after.row.total, before.row.total);
    assert.deepEqual(after.skills, before.skills);
    assert.equal(after.strain, before.strain);
    live('re-read with Skills off');
});

test('a check first played with Skills off gains no skill part in a Re-read with it on', async t => {
    const { host, live } = await begin(t);
    host.features.set('skills.enabled', false);
    await host.send('Shoot.', reply('Shoot.', '? check Archery — the target'));
    const at = host.ctx.chat.length - 1;
    const before = checks(host).at(-1);
    host.features.set('skills.enabled', true);
    await host.turn.reread(at);
    const after = checks(host).at(-1);
    assert.deepEqual(added(after), added(before));
    assert.equal(after.total, before.total);
    live('re-read with Skills on');
});

test('a Re-read of an edited check line follows today\'s switch, as a fresh play does', async t => {
    const { host, live } = await begin(t);
    await host.send('Shoot.', reply('Shoot.', '? check Archery — the target'));
    const at = host.ctx.chat.length - 1;
    host.features.set('skills.enabled', false);
    await host.st.editMessage(at, reply('Shoot.', '? check Archery — the far target'));
    await host.turn.reread(at);
    const once = checks(host);
    assert.equal(once.length, 1, 'the check is still there');
    assert.deepEqual(added(once[0]).filter(([reason]) => /^Archery/.test(reason)), []);
    assert.deepEqual(host.turn.problems().filter(problem => problem.code === 'FEATURE_OFF'), []);
    await host.turn.reread(at);
    assert.equal(checks(host)[0].total, once[0].total);
    live('edited line, Skills off');
});

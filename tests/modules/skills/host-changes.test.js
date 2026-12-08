// The reply's Changes show what skills gained (owner, 3 Dec): a new skill, practice from use, training, and a check's practice in its Rolls row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply } from './host-setup.js';

test('a new skill and practice from use are change lines; a check\'s practice is on its roll', async t => {
    const { host, live } = await begin(t);
    await host.send('I listen to the wind.', reply('The air answers.', '+ skill Windsense | cost: free | rank: Novice | desc: feel the air', '~ practice Archery — read the crosswind | gain: 1', '? check Archery — the far mark | dc: easy'));
    const index = host.ctx.chat.length - 1;
    const lines = (host.sdk.query('reply.changes', { index })?.lines ?? []).map(row => row.line);
    assert.ok(lines.includes('New skill: Windsense (Novice)'), lines.join(' / '));
    const rolls = host.sdk.query('reply.rolls', { index });
    assert.equal(rolls.length, 1);
    const practised = lines.find(line => line.startsWith('Archery +'));
    // (the check runs before the practice line: the practice line is refused, so the roll carries the practice)
    assert.match(rolls[0].note, /^Archery \+\d+ \(\d+\/100\)$/);
    assert.equal(practised, undefined);
    live('changes');
    await host.send('Again.', reply('A real lesson.', '~ practice Archery — read the crosswind under pressure | gain: 1'));
    const after = (host.sdk.query('reply.changes', { index: host.ctx.chat.length - 1 })?.lines ?? []).map(row => row.line);
    assert.ok(after.some(line => /^Archery \+\d+ practice$/.test(line)), after.join(' / '));
});

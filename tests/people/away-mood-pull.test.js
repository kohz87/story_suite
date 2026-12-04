// An away companion is still with You, not benched: mood pull's read of the travelling list keeps them (withAway), so no bench is stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moodSuite, recordOf, world, worldModule } from './relationship-pacing.helpers.js';

// A stand-in for the away table (the real part lives in Story Block's host): one command puts someone in it.
const awayModule = {
    id: 'zz-away', name: 'Away',
    domains: { away: { initial: () => ({ away: {}, home: {} }) } },
    commands: { 'zz.away': (ctx, { name }) => { ctx.draft('away').away.aw_aaaaaaaa = { name, doing: 'scouting', since: 0, back: null, steps: [], rev: 1 }; return { summary: 'away' }; } },
};

test('pull: a travelling companion sent away is not benched; they stay in the party count', async () => {
    const s = await moodSuite({ modules: [worldModule, awayModule] });
    await s.setDay(1);
    await s.say(['~ npc Oren | trust: +1 | with-you: yes']);
    await world(s, { party: [{ id: 'a', name: 'Oren' }] });
    await s.say([]);
    assert.equal(recordOf(s).track?.party, 1, 'travelling: counted in the party');
    const sent = await s.host.sdk.command('zz.away', { name: 'Oren' });
    assert.equal(sent.ok, true, JSON.stringify(sent));
    assert.deepEqual(s.host.sdk.query('people.travelling', {}), [], 'plain: away is not travelling');
    await s.setDay(4);
    await s.say([]);
    const track = recordOf(s).track ?? {};
    assert.equal(track.bench, undefined, 'away is not benched');
    assert.equal(track.party, 1, 'still counted in the party while away');
});

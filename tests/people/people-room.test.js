// How many people NPC State keeps meters for (rule mark `npcRoom`, owner 14 Dec: a long story met its 81st and the new ones were refused): 400. A reply
// from before the mark is refused the 81st as it was, live and on a Re-read; a deleted reply and a rebuild give the same people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NPCS, initialNpcSlice, validateNpcSlice } from '../../modules/people/meters/npc-meters.js';
import { peopleRoom } from '../../modules/people/meters/npc-meters-config-parts/people-room.js';
import { suite } from './helpers/pacing-suite.js';
import { olderReplies } from './relationship-pacing.helpers.js';

const bonds = s => s.host.head().domains.people.bonds.npcs;
const agrees = s => { const live = JSON.stringify(s.host.head()); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head()), live, 'replay equals live'); };
async function crowd(to) {
    const s = await suite({ allowance: null });
    for (let from = Object.keys(bonds(s) ?? {}).length; from < to; from = Object.keys(bonds(s)).length) {
        await s.say(Array.from({ length: Math.min(20, to - from) }, (_, i) => `+ npc Guard ${from + i + 1} | trust: +1`));
        assert.ok(Object.keys(bonds(s)).length > from, 'the crowd grows');
    }
    assert.equal(Object.keys(bonds(s)).length, to);
    return s;
}

test('the room: all of it for a marked reply and for the reader, 80 for a reply from before the mark', () => {
    assert.equal(MAX_NPCS, 400);
    assert.equal(peopleRoom({ carrier: { rules: ['npcRoom'] } }), 400);
    assert.equal(peopleRoom({ carrier: { rules: ['noBackfire'] } }), 80);
    assert.equal(peopleRoom({}), 400);
    const npcs = count => ({ ...initialNpcSlice(), npcs: Object.fromEntries(Array.from({ length: count }, (_, i) => [`npc_g${i}`, { name: `G${i}`, meters: {}, stages: {}, unlocked: [], milestones: {} }])) });
    assert.deepEqual(validateNpcSlice(npcs(400)), []);
    assert.match(validateNpcSlice(npcs(401)).join(' '), /up to 400 people/);
});

test('the 81st person is added and goes on being written; nobody loses a number; deleting the reply takes only them away', async () => {
    const s = await crowd(80);
    const before = JSON.stringify(bonds(s));
    const at = await s.say(['+ npc Arn | trust: +1']);
    assert.equal(s.npc('Arn').meters.trust, 1);
    assert.equal(Object.keys(bonds(s)).length, 81);
    await s.say(['~ npc Arn | trust: +1']);
    assert.equal(s.npc('Arn').meters.trust, 2);
    const { npc_arn: arn, ...others } = bonds(s);
    assert.ok(arn);
    assert.equal(JSON.stringify(others), before, 'everyone else is as they were');
    agrees(s);
    await s.host.st.deleteMessage(s.host.store.headIndex());
    await s.host.st.deleteMessage(at);
    assert.equal(JSON.stringify(bonds(s)), before);
    agrees(s);
});

test('a reply from before the mark is refused the 81st, live and on a Re-read; the next reply adds them', async () => {
    const s = await crowd(80);
    const restore = olderReplies(s.host, 'npcRoom');
    const at = await s.say(['+ npc Arn | trust: +1']);
    restore();
    assert.equal(Object.keys(bonds(s)).length, 80);
    assert.match(JSON.stringify(s.host.turn.problems()), /up to 80 people; Arn was not added/);
    await s.host.turn.reread(at);
    assert.equal(Object.keys(bonds(s)).length, 80);
    await s.say(['+ npc Arn | trust: +1']);
    assert.equal(s.npc('Arn').meters.trust, 1);
    agrees(s);
});

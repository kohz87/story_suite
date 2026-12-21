// The beats' tellers and someone from before (modules/director/lives/beat-read.js, from-before.js): with `talk: 1` (a step written since), never someone
// who cannot talk yet (modules/director/can-talk.js); a step from before chooses as it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beatView } from '../../../modules/director/lives/beat-read.js';

const npcs = { npc_kest: { name: 'Kest' }, npc_ys: { name: 'Ys', apparentAge: '~1' }, npc_oren: { name: 'Oren' } };
const list = [{ id: 'npc_kest', name: 'Kest', present: false }, { id: 'npc_ys', name: 'Ys', present: true }, { id: 'npc_oren', name: 'Oren', present: true }];
const view = (payload, ties) => {
    const domains = { lives: { rows: {}, told: {}, now: [{ day: 9, seed: 'seed', marks: [] }] }, people: { npcs, turn: 4 } };
    const query = name => (name === 'people.list' ? list : name === 'people.ties' ? ties : null);
    return beatView({ ctx: { read: name => domains[name], draft: () => ({}) }, query, payload: { lives: 1, beats: 1, ...payload }, clock: 10 * 1440 });
};

test('a teller can talk: Ys, under 1, tells nothing of Kest with talk: 1; Oren does; before, Ys did', () => {
    const ys = [{ aId: 'npc_kest', bId: 'npc_ys' }];
    assert.equal(view({}, ys).tellerOf('npc_kest'), 'npc_ys', 'a step from before');
    assert.equal(view({ talk: 1 }, ys).tellerOf('npc_kest'), null);
    assert.equal(view({ talk: 1 }, [...ys, { aId: 'npc_oren', bId: 'npc_kest' }]).tellerOf('npc_kest'), 'npc_oren');
    assert.deepEqual([view({ talk: 1 }, []).talks('npc_ys'), view({}, []).talks('npc_ys'), view({ talk: 1 }, []).talks('npc_oren')], [false, true, true]);
});

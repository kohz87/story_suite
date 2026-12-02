// Gear integration (Story Block 2.18.0) review fixes G1 to G8: the shared bag goes to the reader's own Character, a lasting legendary flag, the first-name / alias member match, and the item Edit that hands over and wears in one command.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoreModule } from '../../../modules/scene/domains/index.js';
import { createHarness } from './helpers/fake-ctx.js';
import { stocked } from './fixtures.js';
import { legendEarned } from '../../../modules/inventory/index.js';
const gearAnswer = piece => ({ on: true, slots: piece ? { weapon: { name: piece, stats: { STR: 1 }, broken: false } } : {}, statBonus: piece ? { STR: 1 } : {}, carry: { encumbered: false, penalty: 0 } });

test('G4: legendary is earned once a quest ended done; failed or open quests do not', () => {
    const tools = (threads = []) => ({ query: () => threads });
    assert.equal(legendEarned(tools()), false);
    assert.equal(legendEarned(tools([{ kind: 'quest', ended: { outcome: 'done' } }])), true, 'a quest completed');
    assert.equal(legendEarned(tools([{ kind: 'quest', ended: { outcome: 'failed' } }, { kind: 'quest', ended: null }])), false, 'failed or open quests do not');
    assert.equal(legendEarned({ query: () => { throw new Error('y'); } }), false);
});

test('G7: Equipped by is all or nothing: if the hand-over is refused the item stays with its owner; else it moves and is worn, in one command (any slot, H26)', async () => {
    const module = createCoreModule({ hooks: () => [], settings: () => ({}), extras: { gearOn: () => true, persona: () => 'Astra' } });
    const state = stocked(module);
    state.domains.inventory.defs['pack.fantasy/iron-sword'].slot = 'weapon';
    const h = createHarness([module], { state });
    const run = payload => h.run('item.equip', payload, { cause: 'ui', extra: { feature: id => id === 'story-block.gear' || id === 'story-block.rpg' } });
    const stackOf = () => Object.values(h.state.domains.inventory.stacks).find(item => item.def === 'pack.fantasy/iron-sword');
    const before = [stackOf().owner, stackOf().equipped];
    const refused = await run({ stack: stackOf().id, owner: 'not an owner', slot: 'weapon', transfer: true });
    assert.equal(refused.ok, false);
    assert.deepEqual([stackOf().owner, stackOf().equipped], before, 'nothing moved');
    const done = await run({ stack: stackOf().id, owner: 'npc_ren', slot: 'body', transfer: true });
    assert.equal(done.ok, true, JSON.stringify(done));
    assert.deepEqual([stackOf().owner, stackOf().equipped], ['npc_ren', 'body']);
});

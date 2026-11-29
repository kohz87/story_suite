// What the narrator is told of same-named things kept as several stacks (each story line brings its own note; owner, 29 Nov: "same name items don't get consolidated"):
// one phrase with the count summed and the first note that says something. Only the telling changes; the stacks stay as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTail } from '../../../modules/inventory/index.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: '' };
const stateOf = (defs, stacks) => ({ domains: { inventory: {
    defs: Object.fromEntries(defs.map(([id, name]) => [id, { id, name, kind: 'goods' }])),
    stacks: Object.fromEntries(stacks.map(([id, def, qty, note, owner = 'party']) => [id, { id, def, owner, qty, equipped: null, note }])),
    wallets: {},
} } });
const carried = state => inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800 }).lines.filter(line => /^Carried/.test(line));

test('same-named stacks read as one phrase: the count summed, the first note that says something', () => {
    const state = stateOf([['d0', 'Rope'], ['d1', 'Lantern']], [['s0', 'd0', 2, ''], ['s1', 'd0', 3, 'tarred hemp'], ['s2', 'd1', 1, 'dented'], ['s3', 'd0', 1, 'frayed']]);
    assert.deepEqual(carried(state), ['Carried: Lantern (dented), Rope ×6 (tarred hemp)']);
    assert.equal(Object.keys(state.domains.inventory.stacks).length, 4, 'the stacks are not touched');
    assert.equal(state.domains.inventory.stacks.s0.qty, 2);
});

test('a name with one stack reads as before; another owner\'s stacks stay on their own line', () => {
    const state = stateOf([['d0', 'Rope']], [['s0', 'd0', 2, 'tarred hemp'], ['s1', 'd0', 1, 'silk', 'astra']]);
    const lines = carried(state);
    assert.equal(lines[0], 'Carried: Rope ×2 (tarred hemp)');
    assert.equal(lines.length, 2);
    assert.match(lines[1], /^Carried \(.+\): Rope \(silk\)$/);
});

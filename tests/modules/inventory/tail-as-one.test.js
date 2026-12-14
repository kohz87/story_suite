// What the narrator is told of same-named things kept as several stacks (each story line brings its own note; owner, 29 Nov: "same name items don't get consolidated"):
// one phrase with the count summed and up to two differing notes (loose things of one kind; equipment only when alike in everything: pile-key.test.js). Only the telling changes; the stacks stay as they are.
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

test('same-named stacks read as one phrase: the count summed, the notes that differ', () => {
    const state = stateOf([['d0', 'Rope'], ['d1', 'Lantern']], [['s0', 'd0', 2, ''], ['s1', 'd0', 3, 'tarred hemp'], ['s2', 'd1', 1, 'dented'], ['s3', 'd0', 1, 'frayed']]);
    assert.deepEqual(carried(state), ['Carried: Lantern (dented), Rope ×6 (tarred hemp; frayed)']);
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

// stacks: [id, name, qty, note, { kind?, key?, equipped? }], each with a definition of its own, as story lines make them.
const mixed = (stacks) => ({ domains: { inventory: {
    defs: Object.fromEntries(stacks.map(([id, name, , , extra = {}]) => [`d_${id}`, { id: `d_${id}`, name, kind: extra.kind ?? 'goods' }])),
    stacks: Object.fromEntries(stacks.map(([id, , qty, note, extra = {}]) => [id, { id, def: `d_${id}`, owner: 'party', qty, equipped: null, note, ...(extra.key ? { key: true } : {}) }])),
    wallets: {},
} } });
const told = state => inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800 }).lines.filter(line => /^(?:Carried|Supplies)/.test(line));

test('unworn equipment with notes of its own is told piece by piece, gear on or off', () => {
    const state = mixed([['s0', 'Iron Sword', 1, 'Rell\'s own', { kind: 'equipment' }], ['s1', 'Iron Sword', 1, 'notched', { kind: 'equipment' }]]);
    assert.deepEqual(told(state), ['Carried: Iron Sword (Rell\'s own), Iron Sword (notched)']);
    assert.deepEqual(inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, gear: true }).lines.find(line => line.startsWith('Carried')), 'Carried: Iron Sword (Rell\'s own), Iron Sword (notched)');
});

test('another kind, or a key item, stays apart from a thing of the same name', () => {
    assert.deepEqual(told(mixed([['s0', 'Ring', 1, ''], ['s1', 'Ring', 1, 'signet', { kind: 'equipment' }]])), ['Carried: Ring (signet), Ring']);
    assert.deepEqual(told(mixed([['s0', 'Tonic', 2, ''], ['s1', 'Tonic', 3, '', { kind: 'consumable' }]])), ['Carried: Tonic ×3, Tonic ×2']);
    assert.deepEqual(told(mixed([['s0', 'Letter', 1, 'sealed', { key: true }], ['s1', 'Letter', 1, 'torn']])), ['Carried: Letter (sealed), Letter (torn)']);
});

test('notes are judged as they are told: where a thing was found never hides what another says', () => {
    assert.deepEqual(told(mixed([['s0', 'Rope', 1, 'found at the drain'], ['s1', 'Rope', 1, 'tarred hemp']])), ['Carried: Rope ×2 (tarred hemp)']);
    assert.deepEqual(told(mixed([['s0', 'Rope', 1, 'tarred hemp'], ['s1', 'Rope', 1, 'Tarred hemp, found in the cellar']])), ['Carried: Rope ×2 (tarred hemp)']);
});

test('differing notes are kept: two are told, and "…" stands for any more', () => {
    const two = [['s0', 'Letter', 1, 'from the duke'], ['s1', 'Letter', 1, 'from your sister']];
    assert.deepEqual(told(mixed(two)), ['Carried: Letter ×2 (from the duke; from your sister)']);
    assert.deepEqual(told(mixed([...two, ['s2', 'Letter', 1, 'unsigned']])), ['Carried: Letter ×3 (from the duke; from your sister; …)']);
});

test('the owner\'s case: both batches read as one, each note whole', () => {
    const state = mixed([['s0', 'Dressed Wolf-Meat', 2, 'two lean haunches wrapped in hide'], ['s1', 'Dressed Wolf-Meat', 2, 'two more haunches']]);
    assert.deepEqual(told(state).map(line => line.replace(/^[^:]+: /, '')), ['Dressed Wolf-Meat ×4 (two lean haunches wrapped in hide; two more haunches)']);
});

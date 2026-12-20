// Several alike pieces of gear kept one stack each (a story's "+ item Boning knives | qty: 6 | kind: weapon") are one line with their count in the Bag tab
// and in what the narrator is told, while each piece stays its own stack: one can be worn, used up or put down, and the rest are still counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pileKey } from '../../../modules/inventory/pile-key.js';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { bagTabTree } from '../../../ui/select/bag-tree-view.js';
import { fresh, reply, stacksNamed, same } from './bag-flow.helpers.js';

const LINE = '+ item Boning knives | qty: 6 | kind: weapon | in: Burlap sack | desc: balanced for throwing';
const tree = (host, newStacks = []) => bagTabTree(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav', newStacks });
const rowsOf = node => [...node.rows, ...node.subs.flatMap(rowsOf)];
const shown = (host, name = 'Boning knives') => tree(host).flatMap(rowsOf).filter(row => row.name === name).map(row => [row.qty, row.where.split(' › ').at(-1)]);
const tail = host => { const { lines, optional } = inventoryTail(host.head(), { currency: host.sdk.query('inventory.currency'), chars: 2000, optionalChars: 800 }); return [...lines, ...optional].join('\n'); };

async function six(t) {
    const host = await fresh(t);
    await host.send('Loot.', reply('Six knives.', ['+ item Burlap sack', LINE]));
    return host;
}

test('six knives of one line are one row and one phrase, and six stacks', async t => {
    const host = await six(t);
    assert.equal(stacksNamed(host, 'Boning knives').length, 6);
    assert.deepEqual(shown(host), [[6, 'Burlap sack']]);
    assert.match(tail(host), /Boning knives ×6/);
    assert.equal(tail(host).match(/Boning knives/g).length, 1);
    const top = tree(host)[0];
    assert.equal(top.count, rowsOf(top).length, 'a group counts the rows it shows');
    assert.equal(top.subs.find(sub => sub.title === 'Burlap sack').count, 1);
    await same(t, host, 'six knives');
});

test('used up, worn and put down: the rest are still one row with what is left', async t => {
    const host = await six(t);
    await host.send('Throw.', reply('Two fly.', ['- item Boning knives | qty: 2']));
    assert.deepEqual(shown(host), [[4, 'Burlap sack']]);
    assert.equal((await host.sdk.command('inventory.equip', { stack: stacksNamed(host, 'Boning knives')[0].id, slot: 'weapon' })).ok, true);
    assert.deepEqual(shown(host).sort(), [[1, 'Equipment'], [3, 'Burlap sack']].sort());
    assert.match(tail(host), /Boning knives ×3/);
    assert.match(tail(host), /Equipped: Boning knives(?:,|\n)/);
});

test('alike things at a place are told as one, what holds something stays its own', () => {
    const def = (id, name, kind) => ({ id, name, kind, stack: kind !== 'equipment' });
    const at = (id, d, extra = {}) => ({ id, def: d, owner: 'party', qty: 1, equipped: null, note: '', place: 'Old barn', ...extra });
    const inventory = { wallets: {}, defs: { k: def('k', 'Knife', 'equipment'), c: def('c', 'Chest', 'goods') }, stacks: { a: at('a', 'k'), b: at('b', 'c'), c: at('c', 'k'), d: at('d', 'k', { in: 'b' }), e: at('e', 'k', { in: 'b' }) } };
    const { optional } = inventoryTail({ domains: { inventory, scene: { place: { name: 'Old barn' } } } }, { currency: { name: 'gold', plural: 'gold', short: 'g' }, chars: 2000, optionalChars: 800 });
    assert.equal(optional.length, 1);
    assert.match(optional[0], /Chest, holding Knife ×2/);
    assert.match(optional[0], /: Knife ×2|, Knife ×2/);
});

test('at a place, what a companion left is not added to yours', () => {
    const rope = (id, owner, qty) => ({ id, def: 'r', owner, qty, equipped: null, note: '', place: 'Old barn' });
    const inventory = { wallets: {}, defs: { r: { id: 'r', name: 'Rope', kind: 'goods', stack: true } }, stacks: { a: rope('a', 'party', 2), b: rope('b', 'npc_ys', 1), c: rope('c', 'party', 1) } };
    const { optional } = inventoryTail({ domains: { inventory, scene: { place: { name: 'Old barn' } } } }, { currency: { name: 'gold', plural: 'gold', short: 'g' }, chars: 2000, optionalChars: 800 });
    assert.deepEqual(optional, ['At Old barn (here): Rope ×3, Rope']);
});

test('gear that differs in anything is its own line; other things differ by kind, name, condition and key alone', () => {
    const knife = { kind: 'equipment', name: 'Knife', note: '', desc: 'plain', rarity: 'common' };
    assert.equal(pileKey(knife), pileKey({ ...knife, name: 'knife ' }));
    for (const other of [{ note: 'Rell\'s own' }, { desc: 'notched' }, { rarity: 'rare' }, { cond: 20 }, { bound: { who: 'Ys' } }, { key: true }, { kind: 'goods' }]) assert.notEqual(pileKey(knife), pileKey({ ...knife, ...other }), JSON.stringify(other));
    const rope = { kind: 'goods', name: 'Rope', note: 'frayed' };
    assert.equal(pileKey(rope), pileKey({ ...rope, note: 'tarred' }));
});

test('the Bag tab keeps things with another description apart, and a pile is new when one of it is', () => {
    const item = (stack, fields = {}) => ({ stack, def: 'd', name: 'Rope', qty: 2, owner: 'party', ownPath: [], desc: '', inside: null, worn: null, place: null, carrier: null, rarity: 'common', pile: 'rope', ...fields });
    const [top] = bagTabTree({ items: [item('a'), item('b'), item('c', { desc: 'silk' })], people: [] }, { newStacks: ['b'] });
    assert.deepEqual(top.rows.map(row => [row.stack, row.qty, row.desc, row.isNew]), [['a', 4, '', true], ['c', 2, 'silk', false]]);
});

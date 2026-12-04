// The Carried group: containers with what is inside them as folding groups, the loose items grouped by kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carriedTree } from '../../../modules/inventory/container-tree.js';

const row = (stack, kind, extra = {}) => ({ stack, name: stack, kind, qty: 1, desc: '', equipped: null, in: null, ...extra });

test('loose items are grouped by kind, in kind order', () => {
    const groups = carriedTree([row('rope', 'goods'), row('bread', 'consumable'), row('coin', 'goods'), row('ax', 'weapon')]);
    assert.deepEqual(groups.map(group => group.name), ['Food', 'Goods', 'weapon']);
    const goods = groups.find(group => group.name === 'Goods');
    assert.deepEqual(goods.rows.map(item => item.stack), ['rope', 'coin']);
});

test('a container holding something is a folding group with its contents', () => {
    const groups = carriedTree([row('pack', 'goods'), row('quiver', 'goods', { in: 'pack' }), row('arrows', 'ammo', { in: 'quiver' }), row('rope', 'goods', { in: 'pack' })]);
    assert.equal(groups.length, 1);
    const [pack] = groups;
    assert.equal(pack.type, 'container');
    assert.equal(pack.row.stack, 'pack');
    const quiver = pack.groups.find(group => group.type === 'container');
    assert.equal(quiver.row.stack, 'quiver');
    assert.deepEqual(quiver.groups, [{ type: 'path', name: 'ammo', key: 'ammo', rows: [row('arrows', 'ammo', { in: 'quiver' })], groups: [] }]);
    assert.deepEqual(pack.groups.find(group => group.type === 'path').rows.map(item => item.stack), ['rope']);
});

test('a container with nothing inside is an ordinary item in its kind group', () => {
    const groups = carriedTree([row('pouch', 'goods')]);
    assert.deepEqual(groups, [{ type: 'path', name: 'Goods', key: 'goods', rows: [row('pouch', 'goods')], groups: [] }]);
});

test('an empty list gives no groups', () => {
    assert.deepEqual(carriedTree([]), []);
});

// H17: an item's category path (its definition's `path`) groups the loose items, up to three levels; with none it is under its kind's group.
const inv = defs => ({ defs });
const loose = [row('rope', 'goods', { def: 'a/rope' }), row('bread', 'consumable', { def: 'a/bread' })];

test('an inventory with no paths gives the kind groups, as with no inventory', () => {
    const defs = { 'a/rope': { id: 'a/rope', kind: 'goods' }, 'a/bread': { id: 'a/bread', kind: 'consumable' } };
    assert.deepEqual(carriedTree(loose, inv(defs)).map(node => [node.name, node.rows.map(item => item.stack)]), [['Food', ['bread']], ['Goods', ['rope']]]);
});

test('a path names the groups an item is in, and its first level sorts after the kind groups', () => {
    const defs = { 'a/rope': { id: 'a/rope', kind: 'goods', path: ['Camp kit', 'Ropes'] }, 'a/bread': { id: 'a/bread', kind: 'consumable' } };
    const tree = carriedTree(loose, inv(defs));
    assert.deepEqual(tree.map(node => node.name), ['Food', 'Camp kit']);
    assert.deepEqual([tree[1].rows.length, tree[1].groups[0].name, tree[1].groups[0].rows.map(item => item.stack)], [0, 'Ropes', ['rope']]);
});

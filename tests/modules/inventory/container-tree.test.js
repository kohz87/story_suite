// The Carried group: containers with what is inside them as folding groups, the loose items grouped by kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carriedTree } from '../../../modules/inventory/container-tree.js';

const row = (stack, kind, extra = {}) => ({ stack, name: stack, kind, qty: 1, desc: '', equipped: null, in: null, ...extra });

test('loose items are grouped by kind, in kind order', () => {
    const groups = carriedTree([row('rope', 'goods'), row('bread', 'consumable'), row('coin', 'goods'), row('ax', 'weapon')]);
    assert.deepEqual(groups.map(group => group.kind), ['consumable', 'goods', 'weapon'].filter(kind => groups.some(g => g.kind === kind)));
    const goods = groups.find(group => group.kind === 'goods');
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
    assert.deepEqual(quiver.groups, [{ type: 'kind', kind: 'ammo', rows: [row('arrows', 'ammo', { in: 'quiver' })] }]);
    assert.deepEqual(pack.groups.find(group => group.type === 'kind').rows.map(item => item.stack), ['rope']);
});

test('a container with nothing inside is an ordinary item in its kind group', () => {
    const groups = carriedTree([row('pouch', 'goods')]);
    assert.deepEqual(groups, [{ type: 'kind', kind: 'goods', rows: [row('pouch', 'goods')] }]);
});

test('an empty list gives no groups', () => {
    assert.deepEqual(carriedTree([]), []);
});

// H10: the reader's categories group and order the loose items; with none the tree is what it always was.
const inv = (groups, defs) => ({ defs, ...(groups ? { groups } : {}) });
const loose = [row('rope', 'goods', { def: 'a/rope' }), row('bread', 'consumable', { def: 'a/bread' })];

test('an inventory with no categories gives the same tree as none at all', () => {
    const defs = { 'a/rope': { id: 'a/rope', kind: 'goods' }, 'a/bread': { id: 'a/bread', kind: 'consumable' } };
    assert.deepEqual(carriedTree(loose, inv(null, defs)), carriedTree(loose));
});

test('a reader category and order move an item and name its group', () => {
    const defs = { 'a/rope': { id: 'a/rope', kind: 'goods', group: 'grp-camp' }, 'a/bread': { id: 'a/bread', kind: 'consumable' } };
    const groups = { order: ['grp-camp', 'consumable'], names: { 'grp-camp': 'Camp kit', consumable: 'Rations' } };
    const tree = carriedTree(loose, inv(groups, defs));
    assert.deepEqual(tree.map(node => [node.kind, node.name, node.rows.map(item => item.stack)]), [['grp-camp', 'Camp kit', ['rope']], ['consumable', 'Rations', ['bread']]]);
});

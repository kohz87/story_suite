// The Bag Edit window's draft and planner (H10): each change in the window becomes the one inventory.bagEdit payload, and no change gives null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagEditModel } from '../../../../modules/inventory/bag-edit-model.js';
import { standardInventory } from '../../../modules/inventory/bag-edit.helpers.js';
import { newDraft, planBagEdit } from '../../../../ui/tabs/bag/bag-edit-draft.js';
import { addCategoryDraft, renameCategoryDraft, moveCategoryDraft, setItemGroup } from '../../../../ui/tabs/bag/bag-edit-draft-cats.js';
import { addContainerDraft, renameContainerDraft, removeContainerDraft, setItemWhere } from '../../../../ui/tabs/bag/bag-edit-draft-boxes.js';
import { choicesOf, keyOf, whereOf } from '../../../../ui/tabs/bag/bag-edit-where.js';

const modelOf = (inv = standardInventory(), people = [{ id: 'sai', name: 'Sai' }]) => bagEditModel(inv, { people });
const fresh = (inv, people) => { const model = modelOf(inv, people); return { model, draft: newDraft(model) }; };

test('a draft with no change plans no Save', () => {
    const { model, draft } = fresh();
    assert.equal(planBagEdit(model, draft), null);
});

test('renaming a container and a category, and reordering, plan those changes and nothing else', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].in = 's-quiver';
    const { model, draft } = fresh(inv);
    let next = renameContainerDraft(draft, 's-quiver', 'Case');
    next = renameCategoryDraft(next, 'goods', 'Odds');
    next = moveCategoryDraft(next, 'supply', -1);
    const payload = planBagEdit(model, next);
    assert.deepEqual(payload.containers.rename, [{ stack: 's-quiver', name: 'Case' }]);
    assert.deepEqual(payload.categories.rename, [{ id: 'goods', name: 'Odds' }]);
    assert.equal(payload.categories.order[2], 'supply');
    assert.deepEqual(payload.moves, []);
});

test('a container made with an item put in it plans the make, then the move into the new one', () => {
    const { model, draft } = fresh();
    let next = addContainerDraft(draft, 'Sack');
    next = setItemWhere(next, 's-rope', 'in:new:k1');
    const payload = planBagEdit(model, next);
    assert.deepEqual(payload.containers.add, [{ ref: 'k1', name: 'Sack' }]);
    assert.deepEqual(payload.moves, [{ stack: 's-rope', to: 'carried', container: 'new:k1' }]);
});

test('removing a container moves what is in it out first, and removes it', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].in = 's-quiver';
    const { model, draft } = fresh(inv);
    const next = removeContainerDraft(draft, 's-quiver');
    const payload = planBagEdit(model, next);
    assert.deepEqual(payload.moves, [{ stack: 's-arrows', to: 'carried', container: '' }]);
    assert.deepEqual(payload.containers.remove, ['s-quiver']);
});

test('an item into a new category, and the categories made, are planned with the category refs', () => {
    const { model, draft } = fresh();
    let next = addCategoryDraft(draft, 'Herbs');
    next = setItemGroup(next, 's-rope', 'new:c1');
    const payload = planBagEdit(model, next);
    assert.deepEqual(payload.categories.add, [{ ref: 'c1', name: 'Herbs' }]);
    assert.equal(payload.categories.order.at(-1), 'new:c1');
    assert.deepEqual(payload.categories.set, [{ stack: 's-rope', group: 'new:c1' }]);
});

test('giving and leaving are the destinations of an item; the item\'s own place is offered too', () => {
    const inv = standardInventory();
    inv.stacks['s-lantern'].place = 'Stray Oar';
    const model = modelOf(inv);
    const lantern = model.items.find(item => item.name === 'Lantern');
    const keys = choicesOf(model, lantern).map(choice => choice.key);
    assert.ok(keys.includes('give:sai'));
    assert.ok(keys.includes('left:Stray Oar'));
    assert.ok(keys.includes('loose'));
    const { draft } = fresh(inv);
    const next = setItemWhere(draft, 's-lantern', 'give:sai');
    assert.deepEqual(planBagEdit(model, next).moves, [{ stack: 's-lantern', to: 'give', person: 'sai' }]);
});

test('a worn item is offered loose and gear is offered Worn; a stack of two is not offered to give', () => {
    const model = modelOf();
    const bow = model.items.find(item => item.name === 'Yew bow');
    const rope = model.items.find(item => item.name === 'Rope');
    assert.ok(choicesOf(model, bow).some(choice => choice.key === 'worn'));
    assert.ok(!choicesOf(model, rope).some(choice => choice.key.startsWith('give:')));
});

test('keys and wheres round-trip for each destination', () => {
    assert.equal(keyOf({ to: 'carried', container: 's1' }), 'in:s1');
    assert.deepEqual(whereOf({ place: null, worn: null, inside: null }), { to: 'carried', container: '' });
    assert.deepEqual(whereOf({ place: 'Gull Steps', worn: null, inside: null }), { to: 'left', place: 'Gull Steps' });
    assert.equal(addContainerDraft(newDraft(modelOf()), '  ').made.length, 0, 'a blank name adds nothing');
    assert.equal(setItemGroup(newDraft(modelOf()), 'nope', 'goods').items.nope, undefined);
});

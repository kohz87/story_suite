// The Bag Edit replay witness and guard (H10): a change to anything the Save names, or the containers around it, is a change the guard sees;
// a change to something it does not name is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagEditWitness } from '../../../modules/inventory/bag-edit-witness.js';
import { checkBagEditGuard } from '../../../modules/inventory/bag-edit-guard.js';
import { standardInventory, stack } from './bag-edit.helpers.js';

const hash = value => JSON.stringify(value);
const payload = { moves: [{ stack: 's-arrows', to: 'carried', container: 's-quiver' }] };

test('the witness is the same for the same state, and changes when a named item or its container changes', () => {
    const inv = standardInventory();
    inv.stacks['s-quiver'].in = 's-pack';
    const before = hash(bagEditWitness(inv, payload));
    assert.equal(hash(bagEditWitness(structuredClone(inv), payload)), before);
    const moved = structuredClone(inv);
    delete moved.stacks['s-quiver'].in;
    assert.notEqual(hash(bagEditWitness(moved, payload)), before, 'the quiver\'s container changed');
    const counted = structuredClone(inv);
    counted.stacks['s-arrows'].qty = 11;
    assert.notEqual(hash(bagEditWitness(counted, payload)), before, 'the arrows changed');
});

test('a change to an item the Save does not name leaves the witness as it was', () => {
    const inv = standardInventory();
    const before = hash(bagEditWitness(inv, payload));
    const other = structuredClone(inv);
    other.stacks['s-lantern'].qty = 5;
    assert.equal(hash(bagEditWitness(other, payload)), before);
});

test('a new reference is not looked up in the state; the category groups and the people a give names are in the witness', () => {
    const inv = standardInventory();
    const witness = bagEditWitness(inv, { containers: { add: [{ ref: 'k1', name: 'Sack' }] }, moves: [{ stack: 'new:k1', to: 'worn' }] }, []);
    assert.deepEqual(witness.stacks, [], 'only the stored IDs are read');
    const give = bagEditWitness(inv, { moves: [{ stack: 's-lantern', to: 'give', person: 'sai' }] }, [{ id: 'sai', keepsakes: ['Ring'] }]);
    assert.deepEqual(give.people, [['sai', ['Ring']]]);
    assert.equal(give.groups, null);
});

test('checkBagEditGuard passes on the same state and refuses a changed one with a reason', () => {
    const inv = standardInventory();
    const predicate = { witness: hash(bagEditWitness(inv, payload)) };
    assert.deepEqual(checkBagEditGuard(inv, predicate, payload, [], hash), { ok: true });
    const changed = structuredClone(inv);
    changed.stacks['s-quiver'].qty = 2;
    const verdict = checkBagEditGuard(changed, predicate, payload, [], hash);
    assert.equal(verdict.ok, false);
    assert.match(verdict.reason, /changed since this edit was saved/);
});

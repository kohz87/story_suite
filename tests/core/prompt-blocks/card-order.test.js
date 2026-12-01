// The card's field list in the reader's order: moving a field, and an own field's switch, edit and removal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveCardField, readCardList } from '../../../core/prompt-blocks/card-order.js';
import { setCardField } from '../../../core/prompt-blocks/card-fields.js';
import { addCustomField, removeCustomField, updateCustomField } from '../../../core/prompt-blocks/card-custom.js';

const ids = raw => readCardList(raw).map(field => field.id);
const withHunger = () => addCustomField(undefined, { name: 'Hunger', keep: 'Hunger.' }).setting;

test('the list is the built-ins then the own fields, until the reader moves one', () => {
    const raw = withHunger();
    assert.deepEqual(ids(raw), ['time', 'place', 'weather', 'purse', 'here', 'condition', 'outfit', 'position', 'custom-1']);
    const moved = moveCardField(raw, 'custom-1', 1);
    assert.deepEqual(ids(moved).slice(0, 3), ['time', 'custom-1', 'place']);
    assert.equal(ids(moveCardField(moved, 'time', 99)).at(-1), 'time');
    assert.equal(moveCardField(moved, 'nope', 0), moved);
});

test('an own field starts on, can be switched off, changed, and removed with its switch and place', () => {
    let raw = withHunger();
    assert.equal(readCardList(raw).at(-1).on, true);
    raw = moveCardField(setCardField(raw, 'custom-1', false), 'custom-1', 0);
    assert.equal(readCardList(raw)[0].on, false);
    assert.match(updateCustomField(raw, 'custom-1', { name: '', keep: 'x' }).error, /name/);
    raw = updateCustomField(raw, 'custom-1', { name: 'Thirst', keep: 'Thirst.' }).setting;
    assert.equal(readCardList(raw)[0].label, 'Thirst');
    const gone = removeCustomField(raw, 'custom-1');
    assert.equal(gone.order.includes('custom-1'), false);
    assert.equal(Object.hasOwn(gone.checked, 'custom-1'), false);
});

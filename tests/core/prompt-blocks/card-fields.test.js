// The play card's checklist and own fields: the defaults, one switch, and the validation of a new own field and its narrator block.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_FIELDS, readCardFields, setCardField } from '../../../core/prompt-blocks/card-fields.js';
import { addCustomField, readCustomFields, removeCustomField } from '../../../core/prompt-blocks/card-custom.js';
import { CUSTOM_MAX, CUSTOM_NAME_MAX } from '../../../core/prompt-blocks/card-custom-limits.js';
import { cardFieldBlocks } from '../../../core/prompt-blocks/card-blocks.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';

test('the eight built-in fields are in the design order; six are on by default, outfit and position off', () => {
  assert.deepEqual(CARD_FIELDS.map(field => field.id), ['time', 'place', 'weather', 'purse', 'here', 'condition', 'outfit', 'position']);
  const on = readCardFields(undefined).filter(field => field.on).map(field => field.id);
  assert.deepEqual(on, ['time', 'place', 'weather', 'purse', 'here', 'condition']);
});

test('one field is switched, the others and the own fields are kept; an unknown id is an error', () => {
  const setting = addCustomField(undefined, { name: 'Hunger', keep: 'Hunger in words.' }).setting;
  const next = setCardField(setting, 'outfit', true);
  assert.equal(readCardFields(next).find(field => field.id === 'outfit').on, true);
  assert.equal(readCardFields(next).find(field => field.id === 'place').on, true);
  assert.deepEqual(readCustomFields(next).map(item => item.name), ['Hunger']);
  assert.throws(() => setCardField(setting, 'mood', true), /Unknown card field/);
});

test('a stored value that is not a boolean reads as the default', () => {
  const on = readCardFields({ checked: { place: 'yes', outfit: true } });
  assert.equal(on.find(field => field.id === 'place').on, true);
  assert.equal(on.find(field => field.id === 'outfit').on, true);
});

test('an own field needs a name and what to keep, a unique name and room; the first one gets custom-1', () => {
  assert.match(addCustomField(undefined, { name: ' ', keep: 'x' }).error, /Give the field a name/);
  assert.match(addCustomField(undefined, { name: 'Hunger', keep: '  ' }).error, /Say what the narrator should keep/);
  assert.match(addCustomField(undefined, { name: 'x'.repeat(CUSTOM_NAME_MAX + 1), keep: 'x' }).error, /at most 40/);
  const first = addCustomField(undefined, { name: 'Hunger', keep: 'Hunger in words.' });
  assert.deepEqual(readCustomFields(first.setting), [{ id: 'custom-1', name: 'Hunger', keep: 'Hunger in words.' }]);
  assert.match(addCustomField(first.setting, { name: 'hunger', keep: 'x' }).error, /already on the card/);
});

test('the own fields stop at CUSTOM_MAX, and removing one keeps the rest', () => {
  let setting;
  for (let i = 0; i < CUSTOM_MAX; i += 1) setting = addCustomField(setting, { name: `Field ${i}`, keep: 'x' }).setting;
  assert.match(addCustomField(setting, { name: 'Late', keep: 'x' }).error, /at most 8/);
  const pruned = removeCustomField(setting, 'custom-1');
  assert.equal(readCustomFields(pruned).length, CUSTOM_MAX - 1);
  assert.equal(readCustomFields(pruned)[0].name, 'Field 1');
});

test('each own field is a wording block of module card, and the registry takes them as one replaceable set', () => {
  const setting = addCustomField(undefined, { name: 'Hunger', keep: 'Hunger in words.' }).setting;
  const blocks = cardFieldBlocks(setting);
  assert.deepEqual(blocks, [{ id: 'card.custom-1', module: 'card', title: 'Card: Hunger', kind: 'wording', text: 'Hunger in words.' }]);
  const registry = createBlockRegistry();
  registry.setModuleBlocks('card', blocks);
  assert.equal(registry.get('card.custom-1').text, 'Hunger in words.');
  registry.setModuleBlocks('card', cardFieldBlocks(removeCustomField(setting, 'custom-1')));
  assert.equal(registry.list().length, 0);
});

// The Bag text's purse line (H25): written first as the card shows the purse, read back in the card's units in any order, the coins'
// names or a plain number; a line it cannot read is a line error; changing it puts `purse` in the Save's payload (starting before the story
// began), removing it changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { purseLineOf, purseWords, readPurse } from '../../../modules/inventory/bag-text-purse.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { mockModel, ctxOf, MOCK_TEXT } from './bag-text.helpers.js';

const GSC = { name: 'gold', plural: 'gold', short: 'g', coins: [{ name: 'copper', plural: 'copper', value: 1 }, { name: 'silver', plural: 'silver', value: 10 }, { name: 'gold', plural: 'gold', value: 100 }] };
const GOLD = { name: 'gold', plural: 'gold', short: 'g' };
const PENNIES = { name: 'penny', plural: 'pennies', short: 'p', coins: [{ name: 'penny', plural: 'pennies', value: 1 }, { name: 'pound', plural: 'pounds', value: 240 }] };
const withPurse = (purse, fields = {}) => ({ ...mockModel(), purse, currency: GSC, ...fields });
const plan = (model, change) => {
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), ctxOf(model));
};

test('the purse in the card\'s words: each coin by its first letter while those differ, else by name; one currency by its name', () => {
  assert.equal(purseWords(1656, GSC), '16 g 5 s 6 c');
  assert.equal(purseWords(40, GSC), '4 s');
  assert.equal(purseWords(0, GSC), '0 c');
  assert.equal(purseWords(35, { ...GSC, display: 'base' }), '35 c');
  assert.equal(purseWords(4, GOLD), '4 gold');
  assert.equal(purseWords(241, PENNIES), '1 pound 1 penny', 'two coins with one first letter are said by name');
});

test('the purse read back: the card\'s units in any order, the coins\' names, a plain number in the smallest unit, nothing at all', () => {
  for (const text of ['16 g 5 s 6 c', '6 c 16 g 5 s', '16 G 5 S 6 C', '16 gold 5 silver 6 copper', '5 s 6 copper 16 g', '1656']) assert.deepEqual(readPurse(text, GSC), { amount: 1656 }, text);
  assert.deepEqual(readPurse('0', GSC), { amount: 0 });
  assert.deepEqual(readPurse('4 gold', GOLD), { amount: 4 });
  assert.deepEqual(readPurse('12', GOLD), { amount: 12 });
  assert.deepEqual(readPurse('1 pound 3 pennies', PENNIES), { amount: 243 });
});

test('a purse it cannot read says how to write it in the chat\'s money', () => {
  for (const text of ['', 'lots', '2 bananas', '-3 g', '2.5 g']) assert.deepEqual(readPurse(text, GSC), { error: 'Purse: write it like 2 g 10 s.' }, text);
  assert.deepEqual(readPurse('3 silver', GOLD), { error: 'Purse: write it like 20 gold.' });
  assert.deepEqual(readPurse('2 p', PENNIES), { error: 'Purse: write it like 2 pounds 10 pennies.' }, 'no letters when two coins share one');
});

test('the purse line: "Purse:" with no bar; an item called Purse keeps its bar; parseBagText keeps it apart from the groups', () => {
  assert.equal(purseLineOf('Purse: 4 s'), '4 s');
  assert.equal(purseLineOf('  purse :12 '), '12');
  assert.equal(purseLineOf('Purse | 1 | leather'), null);
  assert.equal(purseLineOf('[Carried]'), null);
  const read = parseBagText(`Purse: 4 s\n\n${MOCK_TEXT}`, ctxOf(mockModel()));
  assert.deepEqual([read.purse, read.errors], [{ line: 1, text: '4 s' }, []]);
  assert.equal(read.items.length, parseBagText(MOCK_TEXT, ctxOf(mockModel())).items.length);
  assert.equal(parseBagText(MOCK_TEXT, ctxOf(mockModel())).purse, null);
  const twice = parseBagText(`Purse: 4 s\n\n${MOCK_TEXT}\nPurse: 5 s`, ctxOf(mockModel()));
  assert.deepEqual(twice.errors.map(error => error.message), [`Line ${MOCK_TEXT.split('\n').length + 3}: Purse: the purse is on line 1 already.`]);
});

test('the Bag text starts with the purse when the model has one, and the window opens with nothing to save', () => {
  const model = withPurse(40);
  const { text, refs } = bagText(model, { reader: 'Rav' });
  assert.equal(text, `Purse: 4 s\n\n${MOCK_TEXT}`);
  assert.deepEqual(refs.slice(0, 2), [null, null]);
  assert.equal(refs.length, text.split('\n').length);
  assert.deepEqual([plan(model, same => same).payload, plan(model, same => same).purse], [null, 40]);
  assert.equal(bagText(mockModel(), { reader: 'Rav' }).text, MOCK_TEXT, 'no purse in the model: no line');
});

test('a changed purse is `purse` in the same Save as the other changes; starting while the story has not begun', () => {
  const changed = plan(withPurse(40), text => text.replace('Purse: 4 s', 'Purse: 1 g 2 c').replace('Fresh boar meat | 1 |', 'Fresh boar meat | 2 |'));
  assert.deepEqual(changed.errors, []);
  assert.deepEqual(changed.payload.purse, { amount: 102 });
  assert.deepEqual(changed.payload.table.edit, [{ stack: 'meat', qty: 2 }]);
  assert.equal(changed.purse, 102);
  assert.deepEqual(plan(withPurse(40, { starting: true }), text => text.replace('Purse: 4 s', 'Purse: 70')).payload, { purse: { amount: 70, starting: true } });
  assert.equal(plan(withPurse(40), text => text.replace('Purse: 4 s', 'Purse: 40 c')).payload, null, 'the same amount written another way changes nothing');
});

test('removing the purse line changes nothing; a line it cannot read is a line error and nothing is sent', () => {
  const gone = plan(withPurse(40), text => text.replace('Purse: 4 s\n\n', ''));
  assert.deepEqual([gone.payload, gone.errors, gone.purse], [null, [], 40]);
  const bad = plan(withPurse(40), text => text.replace('Purse: 4 s', 'Purse: a fortune'));
  assert.equal(bad.payload, null);
  assert.deepEqual(bad.errors, [{ line: 1, message: 'Line 1: Purse: write it like 2 g 10 s.' }]);
  const both = plan(withPurse(40), text => text.replace('Purse: 4 s', 'Purse: x').replace('Fresh boar meat | 1 |', 'Fresh boar meat | none |'));
  assert.deepEqual(both.errors.map(error => error.line), [1, 5], 'the purse line\'s error with the other lines\'');
});

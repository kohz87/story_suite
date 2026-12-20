// "My base" in the Bag Edit: the reader marks a place with "| base" in its header; the Save stores the place names in inventory.bases (at most 8, each
// once), the model carries them, the text writes the mark back, and the Save is guarded like the other Bag edits. With none, nothing is stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagHarness, standardInventory } from './bag-edit.helpers.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { readBagLine } from '../../../modules/inventory/bag-text-line.js';
import { validateInventory } from '../../../modules/inventory/slice.js';
import { bagEditWitness } from '../../../modules/inventory/bag-edit-witness.js';

const plan = (change, model = mockModel()) => {
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), ctxOf(model));
};

test('a header may end with | base, with or without a cap; nothing else about a header changes', () => {
  assert.deepEqual(readBagLine('[Place > Cottage | base]'), { kind: 'header', levels: ['Place', 'Cottage'], number: null, base: true });
  assert.deepEqual(readBagLine('[Place > Cottage | 500 | Base]'), { kind: 'header', levels: ['Place', 'Cottage'], number: 500, base: true });
  assert.deepEqual(readBagLine('[Place > Cottage | 500]'), { kind: 'header', levels: ['Place', 'Cottage'], number: 500 });
  assert.equal(readBagLine('[Place > Cottage | many | base]').kind, 'bad');
});

test('the Save marks and unmarks bases; a second mark of one place changes nothing; the list goes with its last base', () => {
  const bag = bagHarness(standardInventory());
  assert.equal(bag.inv().bases, undefined);
  assert.equal(bag.run({ bases: [{ place: ' Hollin Mill ', on: true }, { place: 'Cistern-Steps Close', on: true }] }).ok, true);
  assert.deepEqual(bag.inv().bases, ['Hollin Mill', 'Cistern-Steps Close']);
  assert.equal(bag.run({ bases: [{ place: 'hollin mill', on: true }] }).ok, true);
  assert.deepEqual(bag.inv().bases, ['Hollin Mill', 'Cistern-Steps Close']);
  assert.equal(bag.run({ bases: [{ place: 'HOLLIN MILL', on: false }, { place: 'Nowhere', on: false }] }).ok, true);
  assert.deepEqual(bag.inv().bases, ['Cistern-Steps Close']);
  bag.run({ bases: [{ place: 'Cistern-Steps Close', on: false }] });
  assert.equal('bases' in bag.inv(), false);
  assert.deepEqual(validateInventory({ ...bag.inv(), stacks: {} }), []);
});

test('at most 8 bases: the ninth is refused and the whole Save changes nothing', () => {
  const bag = bagHarness(standardInventory());
  const eight = Array.from({ length: 8 }, (_, n) => ({ place: `Place ${n}`, on: true }));
  assert.equal(bag.run({ bases: eight }).ok, true);
  const before = JSON.stringify(bag.inv());
  const refused = bag.run({ caps: [{ place: 'Place 0', value: 5 }], bases: [{ place: 'Place 9', on: true }] });
  assert.equal(refused.ok, false);
  assert.equal(JSON.stringify(bag.inv()), before);
  assert.equal(bag.run({ bases: [{ place: 'Place 0', on: false }, { place: 'Place 9', on: true }] }).ok, true, 'one off, one on: eight');
  assert.equal(bag.run({ bases: [{ place: 'x', on: 'yes' }] }).ok, false, 'on is true or false');
  assert.ok(validateInventory({ ...bag.inv(), stacks: {}, bases: [...bag.inv().bases, 'Ninth'] }).length, 'the state check keeps the limit too');
});

test('the Save\'s guard reads the bases only when the Save names some: other Saves keep the witness they had', () => {
  const inv = standardInventory();
  const plain = bagEditWitness(inv, { caps: [{ place: 'A', value: 1 }] });
  assert.equal('bases' in plain, false);
  const some = bagEditWitness(inv, { bases: [{ place: 'A', on: true }] });
  assert.equal(some.bases, null);
  inv.bases = ['A'];
  assert.deepEqual(bagEditWitness(inv, { bases: [{ place: 'A', on: false }] }).bases, ['A']);
});

test('the text writes the mark, also for a base with nothing left at it, and reads it back with no change', () => {
  const model = mockModel();
  assert.ok(!/\| base\]/.test(bagText(model, { reader: 'Rav' }).text), 'no base: no mark');
  Object.assign(model, { bases: ['Bluewatch cottage', 'Empty hall'] });
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Place > Bluewatch cottage \| base\]/);
  assert.match(text, /\[Place > Empty hall \| base\]/);
  const read = parseBagText(text, { reader: 'Rav', people: model.people });
  assert.deepEqual([...read.bases.keys()].sort(), ['bluewatch cottage', 'empty hall']);
  assert.equal(plan(change => change, model).payload, null);
});

test('writing | base on a place header marks it; taking it off a written one unmarks it; a header not written changes nothing', () => {
  const marked = plan(text => text.replace('[Place > Bluewatch cottage]', '[Place > Bluewatch cottage | base]'));
  assert.deepEqual(marked.payload, { bases: [{ place: 'Bluewatch cottage', on: true }] });
  const model = Object.assign(mockModel(), { bases: ['Bluewatch cottage'] });
  assert.deepEqual(plan(text => text.replace(' | base]', ']'), model).payload, { bases: [{ place: 'Bluewatch cottage', on: false }] });
  assert.deepEqual(plan(text => text.replace(/\n*\[Place > Bluewatch cottage \| base\]\n(?:.+\n)*/, '\n'), model).payload?.bases, [{ place: 'Bluewatch cottage', on: false }], 'its header left out: no longer a base');
  const cap = plan(text => text.replace('[Place > Bluewatch cottage]', '[Place > Bluewatch cottage | 500 | base]'));
  assert.deepEqual(cap.payload, { caps: [{ place: 'Bluewatch cottage', value: 500 }], bases: [{ place: 'Bluewatch cottage', on: true }] });
});

test('a base mark is for a place only, and at most 8 are written', () => {
  const wrong = plan(text => text.replace('[Inventory > Rav]', '[Inventory > Rav | base]'));
  assert.match(wrong.errors[0]?.message ?? '', /only a place can be your base/);
  const many = plan(text => `${text}\n${Array.from({ length: 9 }, (_, n) => `[Place > Spot ${n} | base]`).join('\n')}`);
  assert.match(many.errors.at(-1).message, /at most 8 places/);
});

test('a base whose header was renamed or deleted is unmarked in the same Save', () => {
  const model = { ...mockModel(), bases: ['Bluewatch cottage'] };
  const renamed = plan(text => text.replace('[Place > Bluewatch cottage | base]', '[Place > Renamed Spot | base]'), model);
  assert.deepEqual(renamed.payload.bases.map(b => [b.place, b.on]).sort(), [['Bluewatch cottage', false], ['Renamed Spot', true]]);
  const deleted = plan(text => text.replace(/\[Place > Bluewatch cottage \| base\]\n?/, ''), model);
  assert.deepEqual(deleted.payload?.bases, [{ place: 'Bluewatch cottage', on: false }]);
});

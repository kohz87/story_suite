import test from 'node:test';
import assert from 'node:assert/strict';
import { textModel } from '../../../../../ui/tabs/people/dossier-view/text-model.js';

test('empty text has no model', () => {
  assert.equal(textModel(null), null);
  assert.equal(textModel(''), null);
  assert.equal(textModel([]), null);
});

test('two or more "; " clauses are a list, in order, each with its label', () => {
  assert.deepEqual(textModel('Loyalty: high - you are her adventurer; keeps the ledger; Disposition: warm'), {
    as: 'list',
    items: [
      { label: 'Loyalty', text: 'high - you are her adventurer' },
      { label: null, text: 'keeps the ledger' },
      { label: 'Disposition', text: 'warm' },
    ],
  });
});

test('a list given as an array is formatted like its joined text', () => {
  assert.deepEqual(textModel(['Loyalty: steady', 'hums']), textModel('Loyalty: steady; hums'));
});

test('one labelled clause is one paragraph with its label', () => {
  assert.deepEqual(textModel('Disposition: Broadly kind and patient.'), {
    as: 'paragraphs',
    items: [{ label: 'Disposition', text: 'Broadly kind and patient.' }],
  });
});

test('one plain clause is prose, one paragraph when short', () => {
  assert.deepEqual(textModel('A quiet woman who keeps to herself.'), {
    as: 'paragraphs',
    items: [{ label: null, text: 'A quiet woman who keeps to herself.' }],
  });
});

test('line breaks keep their paragraphs; a labelled line keeps its label', () => {
  const model = textModel('She was raised by her aunt.\n\nDisposition: patient\nShe still writes every week.');
  assert.equal(model.as, 'paragraphs');
  assert.deepEqual(model.items, [
    { label: null, text: 'She was raised by her aunt.' },
    { label: 'Disposition', text: 'patient' },
    { label: null, text: 'She still writes every week.' },
  ]);
});

test('no words are lost: the model rejoins to the input apart from separators', () => {
  const text = 'Loyalty: high - you are her adventurer; Voice: low, dry; keeps watch over the camp unasked; Care/Warmth: moderate';
  const words = str => str.replace(/[;:]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
  const joined = textModel(text).items.map(item => [item.label, item.text].filter(Boolean).join(' ')).join(' ');
  assert.equal(words(joined), words(text));
});

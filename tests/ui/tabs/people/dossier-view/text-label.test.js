import test from 'node:test';
import assert from 'node:assert/strict';
import { clauseLabel } from '../../../../../ui/tabs/people/dossier-view/text-label.js';

test('a clause with a short label and a colon gives the label and the rest', () => {
  assert.deepEqual(clauseLabel('Loyalty: high - you are her adventurer'), { label: 'Loyalty', text: 'high - you are her adventurer' });
  assert.deepEqual(clauseLabel('Disposition: Broadly kind and patient.'), { label: 'Disposition', text: 'Broadly kind and patient.' });
  assert.deepEqual(clauseLabel('Honesty/Candor: high - openly insists the rent is too high'), { label: 'Honesty/Candor', text: 'high - openly insists the rent is too high' });
  assert.deepEqual(clauseLabel('Threat Sensitivity: high'), { label: 'Threat Sensitivity', text: 'high' });
});

test('a time, a link, a lower-case word or a clause without a colon is not a label', () => {
  assert.equal(clauseLabel('At 6:15: the bell rings'), null, 'digits never make a label');
  assert.equal(clauseLabel('see https://example.test/x now'), null);
  assert.equal(clauseLabel('loyalty: high'), null, 'a label starts with a capital');
  assert.equal(clauseLabel('She keeps the ledger'), null);
  assert.equal(clauseLabel('Loyalty:high'), null, 'a space is needed after the colon');
});

test('a long phrase before a colon is prose, not a label', () => {
  assert.equal(clauseLabel('Threat sensitivity plus extra: high'), null, 'more than two words');
  assert.equal(clauseLabel('Extraordinarily Whatever Longlabeled Something: text'), null, 'longer than the label limit');
});

test('no label on an empty or missing clause', () => {
  assert.equal(clauseLabel(''), null);
  assert.equal(clauseLabel(null), null);
  assert.equal(clauseLabel('Loyalty: '), null, 'the text after the colon must not be empty');
});

test('a three- or four-word capitalised name is a label; a lower-case phrase is not', () => {
  assert.equal(clauseLabel('The Small Ledger: old').label, 'The Small Ledger');
  assert.equal(clauseLabel('She whispers to him: hush'), null);
});

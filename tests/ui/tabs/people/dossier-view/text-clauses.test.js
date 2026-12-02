import test from 'node:test';
import assert from 'node:assert/strict';
import { splitClauses, splitLines } from '../../../../../ui/tabs/people/dossier-view/text-clauses.js';

test('clauses are the "; " parts, in order, trimmed', () => {
  assert.deepEqual(splitClauses('Loyalty: high - you are her adventurer; Disposition: warm ;Temper: quick'),
    ['Loyalty: high - you are her adventurer', 'Disposition: warm', 'Temper: quick']);
});

test('a list is joined with "; " and split the same way', () => {
  assert.deepEqual(splitClauses(['keeps the ledger', 'hums under her breath']), ['keeps the ledger', 'hums under her breath']);
});

test('line breaks and a trailing semicolon end a clause; empty parts are dropped', () => {
  assert.deepEqual(splitClauses('one;\n\ntwo; ;\n three;'), ['one', 'two', 'three']);
});

test('one plain sentence is one clause, and empty text has none', () => {
  assert.deepEqual(splitClauses('She is kind, and she is patient.'), ['She is kind, and she is patient.']);
  assert.deepEqual(splitClauses(null), []);
  assert.deepEqual(splitClauses(''), []);
  assert.deepEqual(splitClauses(['', '  ']), []);
});

test('splitLines keeps paragraphs apart and drops blank lines', () => {
  assert.deepEqual(splitLines('First paragraph.\n\n  Second one; still prose.\n'), ['First paragraph.', 'Second one; still prose.']);
});

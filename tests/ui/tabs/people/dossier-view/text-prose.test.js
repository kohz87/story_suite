import test from 'node:test';
import assert from 'node:assert/strict';
import { PARAGRAPH_CHARS, PROSE_SPLIT_CHARS, proseParagraphs } from '../../../../../ui/tabs/people/dossier-view/text-prose.js';

const SENTENCE = 'She keeps the guild ledger in neat columns and checks every line twice. ';

test('short prose stays one paragraph, whitespace collapsed', () => {
  assert.deepEqual(proseParagraphs('  She is   quiet.  '), ['She is quiet.']);
  assert.deepEqual(proseParagraphs(''), []);
  assert.deepEqual(proseParagraphs(null), []);
});

test('prose at the split length stays whole; longer prose is split at sentence ends', () => {
  const atLimit = 'x'.repeat(PROSE_SPLIT_CHARS);
  assert.deepEqual(proseParagraphs(atLimit), [atLimit]);
  const long = SENTENCE.repeat(4).trim();
  const paragraphs = proseParagraphs(long);
  assert.ok(paragraphs.length >= 2, 'more than one paragraph');
  for (const paragraph of paragraphs) {
    assert.ok(paragraph.length <= PARAGRAPH_CHARS, 'each paragraph is short');
    assert.match(paragraph, /\.$/, 'each paragraph ends at a sentence end');
  }
  assert.equal(paragraphs.join(' '), long, 'no words lost or changed');
});

test('one sentence longer than a paragraph stays whole', () => {
  const sentence = `${'a long clause, '.repeat(20)}and then the end.`;
  assert.deepEqual(proseParagraphs(sentence), [sentence]);
});

test('abbreviations and single initials do not end a sentence', () => {
  const text = 'Mr. Holloway came in early and sat by the window with his tea and his notes. '
    + 'Dr. Ansel and St. Piran took the long road, and J. Mercer waited there for hours in the rain. '
    + 'The rain did not stop until the bells rang for the evening service, and then they left.';
  const paragraphs = proseParagraphs(text);
  assert.equal(paragraphs.join(' '), text);
  for (const paragraph of paragraphs) assert.doesNotMatch(paragraph, /^(Piran|Mercer|Holloway|Ansel)\b/);
});

test('ellipses and decimals do not split a sentence in the middle of a number or a run of dots', () => {
  const text = 'The price was 3.5 coins and the count came to 4.25 in all, which she said was fair enough. '.repeat(3)
    + 'Then she waited... and waited more, saying nothing at all to anyone in the room that evening.';
  const paragraphs = proseParagraphs(text);
  assert.equal(paragraphs.join(' '), text.replace(/\s+/g, ' ').trim());
  assert.ok(paragraphs.every(paragraph => !/3\.$|4\.$/.test(paragraph)));
});

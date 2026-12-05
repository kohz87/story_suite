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

test('prose with a stray "; " stays prose, not a list cut mid-sentence', () => {
  const text = 'She greets everyone at the desk and asks who you were with. She never shouts; she files. She believes she is only helping.';
  const model = textModel(text);
  assert.equal(model.as, 'paragraphs');
  assert.ok(model.items.map(i => i.text).join(' ').includes('She never shouts; she files.'));
});

test('a long clause in a list splits into paragraphs under its item', () => {
  const long = 'Loyalty: ' + 'She keeps the ledger straight every single evening. '.repeat(6).trim();
  const model = textModel(`${long}; hums`);
  assert.equal(model.as, 'list');
  assert.equal(model.items[0].label, 'Loyalty');
  assert.ok(model.items[0].more.length >= 1);
  assert.equal(model.items[1].more, undefined);
});

test('a keepsake list bolds its three- and four-word names', () => {
  const model = textModel('The Small Ledger: Her second ledger; The Brass Desk Badge: Worn on duty');
  assert.deepEqual(model.items.map(i => i.label), ['The Small Ledger', 'The Brass Desk Badge']);
});

test('an array of long sentences is a list of its items', () => {
  const model = textModel(['Keeps a ledger. Checks it twice.', 'Hums.']);
  assert.equal(model.as, 'list');
  assert.equal(model.items.length, 2);
});

test('array items are never re-split: a semicolon inside an item stays in it', () => {
  const model = textModel(['The Iron Key: A bone key banded in silver; it opens the beacon line.', 'The Ledger: Small and worn']);
  assert.equal(model.as, 'list');
  assert.deepEqual(model.items.map(i => [i.label, i.text]), [['The Iron Key', 'A bone key banded in silver; it opens the beacon line.'], ['The Ledger', 'Small and worn']]);
});

test('an array of unlabelled two-sentence items stays a list with labels kept', () => {
  const model = textModel(['Taps the desk twice before she speaks. Always twice.', 'Loyalty: high - you are her adventurer']);
  assert.equal(model.as, 'list');
  assert.equal(model.items[1].label, 'Loyalty');
});

test('labels: false leaves a leading word and colon as plain text', () => {
  assert.deepEqual(textModel('Last: she dropped it.', { labels: false }), { as: 'paragraphs', items: [{ label: null, text: 'Last: she dropped it.' }] });
});

test('an array of one item is that item whole: its "; " is not a split, and its label stays', () => {
  assert.deepEqual(textModel(['Horn: A bone horn; it calls the beacon line.']), { as: 'paragraphs', items: [{ label: 'Horn', text: 'A bone horn; it calls the beacon line.' }] });
  assert.deepEqual(textModel(['Never sits in public; checks her lantern every hour']), { as: 'paragraphs', items: [{ label: null, text: 'Never sits in public; checks her lantern every hour' }] });
  assert.equal(textModel(['  ']), null);
});

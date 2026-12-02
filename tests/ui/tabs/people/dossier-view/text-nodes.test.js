import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { formattedText } from '../../../../../ui/tabs/people/dossier-view/text-nodes.js';

test('empty text gives an empty wrapper', () => {
  installFakeDom();
  const node = formattedText('');
  assert.equal(node.className, 'dfmt');
  assert.equal(node.textContent, '');
});

test('a "; " list is a ul with one li per clause, the label bold', () => {
  installFakeDom();
  const node = formattedText('Loyalty: high - you are her adventurer; keeps the ledger');
  assert.equal(node.className, 'dfmt');
  const list = node.querySelector('ul.dlist');
  assert.ok(list, 'a list');
  const items = list.querySelectorAll('li');
  assert.equal(items.length, 2);
  assert.equal(items[0].querySelector('strong').textContent, 'Loyalty');
  assert.equal(items[0].textContent, 'Loyalty: high - you are her adventurer');
  assert.equal(items[1].querySelector('strong'), null, 'an unlabelled clause has no bold');
  assert.equal(items[1].textContent, 'keeps the ledger');
});

test('a labelled single clause is a paragraph with its label bold', () => {
  installFakeDom();
  const node = formattedText('Disposition: Broadly kind and patient.');
  const paragraphs = node.querySelectorAll('p');
  assert.equal(paragraphs.length, 1);
  assert.equal(paragraphs[0].querySelector('strong').textContent, 'Disposition');
  assert.equal(paragraphs[0].textContent, 'Disposition: Broadly kind and patient.');
  assert.equal(node.querySelector('ul'), null);
});

test('long prose is several paragraphs with the words kept in order', () => {
  installFakeDom();
  const text = 'She keeps the guild ledger in neat columns and checks every line twice. '.repeat(4).trim();
  const paragraphs = formattedText(text).querySelectorAll('p');
  assert.ok(paragraphs.length >= 2);
  assert.equal(paragraphs.map(p => p.textContent).join(' '), text);
});

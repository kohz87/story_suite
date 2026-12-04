// One News row: its title and last-heard day, the detail a tap shows, and Edit handing the world item to editNews.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { newsRow } from '../../../../ui/tabs/journal/news-row.js';

const item = {
  id: 'n1', title: 'Two mules lost', summary: 'On the Kingfisher road', state: 'ongoing',
  heard: [{ where: 'Bluewatch', when: 'first', from: 'Oyla', how: 'rumour' }, { where: 'Bluewatch', when: 'today', from: 'Oyla', how: 'rumour' }],
};
const row = { id: 'n1', title: 'Two mules lost', when: 'today', state: 'ongoing' };

test('the row shows the title and the last heard day', () => {
  installFakeDom();
  const el = newsRow(row, item, {});
  assert.equal(el.querySelector('.jnl-ntitle').textContent, 'Two mules lost');
  assert.equal(el.querySelector('.jnl-nwhen').textContent, 'today');
  assert.equal(el.querySelector('.jnl-nrow').dataset.row, 'n1');
});

test('a tap shows the summary, the state with how it was heard, and the first heard day', () => {
  installFakeDom();
  const el = newsRow(row, item, {});
  el.querySelector('.jnl-nrow').click();
  const text = el.querySelector('.jnl-more').textContent;
  assert.match(text, /On the Kingfisher road/);
  assert.match(text, /ongoing · rumour · last news: heard Bluewatch, today · from Oyla · first heard first/);
});

test('Edit hands the world item to editNews; no Edit without the callback', () => {
  installFakeDom();
  const seen = [];
  const el = newsRow(row, item, { editNews: got => seen.push(got) });
  el.querySelector('.jnl-nrow').click();
  el.querySelector('.jnl-act').click();
  assert.deepEqual(seen, [item]);
  const plain = newsRow(row, item, {});
  plain.querySelector('.jnl-nrow').click();
  assert.equal(plain.querySelector('.jnl-act'), null);
});

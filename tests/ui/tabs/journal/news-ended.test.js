// The News box's Past news box: folded by default, its rows, and the link to the Calendar only when older ended news exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { h } from '../../../../ui/kit/dom.js';
import { endedBox, OLDER_WORDS } from '../../../../ui/tabs/journal/news-ended.js';
import { makeCtx } from './needs-helpers.js';

const rowNodes = count => Array.from({ length: count }, (_, i) => h('p', { class: 'row' }, `row ${i}`));

test('no rows and nothing older: no Past news box', () => {
  installFakeDom();
  assert.equal(endedBox([], 0, makeCtx()), null);
});

test('the Past news box is folded by default and counts the rows shown', () => {
  installFakeDom();
  const box = endedBox(rowNodes(3), 0, makeCtx());
  assert.equal(box.dataset.fold, 'news-ended');
  assert.equal(box.getAttribute('open') !== null, false);
  assert.equal(box.querySelector('.su-fold-title').textContent, 'Past news');
  assert.equal(box.querySelector('.su-fold-count').textContent, '3');
});

test('with older news, the box ends with a link that opens the Calendar', () => {
  installFakeDom();
  const ctx = makeCtx();
  const box = endedBox(rowNodes(10), 4, ctx);
  const link = box.querySelector('.jnl-older');
  assert.equal(link.textContent, OLDER_WORDS);
  assert.equal(OLDER_WORDS, 'Older news is in the Calendar ›');
  link.click();
  assert.deepEqual(ctx.went, ['calendar']);
});

test('no link when nothing is older than the shown ended news', () => {
  installFakeDom();
  const box = endedBox(rowNodes(2), 0, makeCtx());
  assert.equal(box.querySelector('.jnl-older'), null);
});

test('only older news (no rows shown) still gives the box and its link', () => {
  installFakeDom();
  const box = endedBox([], 2, makeCtx());
  assert.equal(box.querySelector('.su-fold-count').textContent, '0');
  assert.ok(box.querySelector('.jnl-older'));
});

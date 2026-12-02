// The Journal's News split: current news first, the ended news capped at ENDED_LIMIT (10), the rest counted as older.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitNews, ENDED_LIMIT } from '../../../ui/select/journal-news-split.js';

const item = (n, state) => ({ id: `n${n}`, title: `News ${n}`, state, heard: [{ when: `day ${n}` }] });
const ids = rows => rows.map(row => row.id);

test('the ended limit is ten', () => {
  assert.equal(ENDED_LIMIT, 10);
});

test('current news comes first and the ended news follow, each in the world\'s order', () => {
  const news = [item(1, 'ongoing'), item(2, 'resolved'), item(3, 'looming'), item(4, 'resolved')];
  const split = splitNews(news);
  assert.deepEqual(ids(split.current), ['n1', 'n3']);
  assert.deepEqual(ids(split.ended), ['n2', 'n4']);
  assert.equal(split.older, 0);
});

test('at most ten ended items are kept; the rest are counted as older', () => {
  const news = [item(1, 'ongoing'), ...Array.from({ length: 12 }, (_, i) => item(i + 2, 'resolved'))];
  const split = splitNews(news);
  assert.equal(split.ended.length, 10);
  assert.deepEqual(ids(split.ended), Array.from({ length: 10 }, (_, i) => `n${i + 2}`));
  assert.equal(split.older, 2);
  assert.deepEqual(ids(split.current), ['n1']);
});

test('a custom limit caps the ended group the same way', () => {
  const news = Array.from({ length: 5 }, (_, i) => item(i + 1, 'resolved'));
  const split = splitNews(news, { limit: 3 });
  assert.deepEqual(ids(split.ended), ['n1', 'n2', 'n3']);
  assert.equal(split.older, 2);
});

test('an all-ended list has no current news; an all-current list has no ended news', () => {
  const ended = splitNews(Array.from({ length: 11 }, (_, i) => item(i + 1, 'resolved')));
  assert.deepEqual(ended.current, []);
  assert.equal(ended.ended.length, 10);
  assert.equal(ended.older, 1);
  const current = splitNews([item(1, 'ongoing'), item(2, 'looming')]);
  assert.equal(current.ended.length, 0);
  assert.equal(current.older, 0);
  assert.equal(current.current.length, 2);
});

test('stale news is left out of both groups; missing news gives empty groups', () => {
  const stale = { ...item(9, 'resolved'), stale: true };
  const split = splitNews([stale, item(1, 'ongoing')]);
  assert.deepEqual(ids(split.current), ['n1']);
  assert.deepEqual(split.ended, []);
  assert.deepEqual(splitNews(null), { current: [], ended: [], older: 0 });
});

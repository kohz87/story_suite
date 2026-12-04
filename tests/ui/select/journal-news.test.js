// Journal news rows: stale items left out, the last heard day shown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newsRows } from '../../../ui/select/journal-news.js';

test('news rows carry the last heard day and leave stale items out', () => {
  const rows = newsRows([
    { id: 'n1', title: 'Two mules lost', state: 'ongoing', heard: [{ when: 'first' }, { when: 'today' }] },
    { id: 'n2', title: 'Old flood', state: 'resolved', stale: true, heard: [] },
    { id: 'n3', title: 'Trapper party overdue', state: 'rumour', heard: [] },
  ]);
  assert.deepEqual(rows, [
    { id: 'n1', title: 'Two mules lost', when: 'today', state: 'ongoing' },
    { id: 'n3', title: 'Trapper party overdue', when: '', state: 'rumour' },
  ]);
  assert.deepEqual(newsRows(null), []);
});

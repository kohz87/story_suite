import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { boxRows } from '../../../../../ui/tabs/people/dossier-view/box-rows.js';
import { openedBoxes, reopenBoxes } from '../../../../../ui/tabs/people/dossier-view/box-open.js';
import { h } from '../../../../../ui/kit/dom.js';

const sheet = () => h('div', null, h('section', { class: 'dsec', dataset: { section: 'who' } },
  boxRows([{ label: 'Habits', text: 'word '.repeat(60) }, { label: 'Voice', text: 'word '.repeat(60) }])));

test('the opened texts are listed, and opened again in a fresh sheet', () => {
  installFakeDom();
  const first = sheet();
  first.querySelectorAll('.dmore')[1].click();
  const keys = openedBoxes(first);
  assert.deepEqual(keys, ['who|Voice']);
  const second = sheet();
  assert.deepEqual(openedBoxes(second), []);
  reopenBoxes(second, keys);
  assert.deepEqual(openedBoxes(second), ['who|Voice']);
});

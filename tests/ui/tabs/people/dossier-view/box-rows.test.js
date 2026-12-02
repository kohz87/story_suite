import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { boxRows } from '../../../../../ui/tabs/people/dossier-view/box-rows.js';

/** The row shapes of a grid: for each row, its class and the labels of its boxes. */
const shape = grid => grid.childNodes.map(row => [row.className, row.childNodes.map(box => box.querySelector('.bl').textContent)]);

test('no box with text gives no grid', () => {
  installFakeDom();
  assert.equal(boxRows([]), null);
  assert.equal(boxRows([{ label: 'Wants', text: null }, { label: 'Voice', text: '' }, { label: 'Likes', text: [] }]), null);
});

test('a wide box takes its own row; two short boxes share one row', () => {
  installFakeDom();
  const grid = boxRows([
    { label: 'Personality', text: 'eager\nand fierce' },
    { label: 'Mood', text: 'warm' },
    { label: 'Where', text: 'the desk' },
    { label: 'Voice', text: 'quick\nand soft' },
  ]);
  assert.equal(grid.className, 'dboxes');
  assert.deepEqual(shape(grid), [
    ['drow one', ['Personality']],
    ['drow two', ['Mood', 'Where']],
    ['drow one', ['Voice']],
  ]);
});

test('a short box with no partner takes the whole row, so nothing is left beside it empty', () => {
  installFakeDom();
  const grid = boxRows([{ label: 'Wants', text: 'a fight' }, { label: 'Background', text: 'long ago\nand far' }]);
  assert.deepEqual(shape(grid), [['drow one', ['Wants']], ['drow one', ['Background']]]);
});

test('a short box before a wide one is not held back to pair with a later short box', () => {
  installFakeDom();
  const grid = boxRows([{ label: 'Wants', text: 'a' }, { label: 'Habits', text: 'b\nb' }, { label: 'Likes', text: 'c' }, { label: 'Knows', text: 'd' }]);
  assert.deepEqual(shape(grid), [['drow one', ['Wants']], ['drow one', ['Habits']], ['drow two', ['Likes', 'Knows']]]);
});

test('an empty box is not drawn', () => {
  installFakeDom();
  const grid = boxRows([{ label: 'Wants', text: 'a' }, { label: 'Dislikes', text: null }, { label: 'Keepsake', text: 'ring' }]);
  assert.deepEqual(shape(grid), [['drow two', ['Wants', 'Keepsake']]]);
  assert.equal(grid.textContent.includes('Dislikes'), false);
});

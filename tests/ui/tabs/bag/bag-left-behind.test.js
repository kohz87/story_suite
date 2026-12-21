// "Left behind" on the Bag tab (with a base marked): people first, then the bases (open, marked Base), then the other places in one fold shut by
// default, each with a Remove all that asks once and sends the stacks left there as one Bag Edit table delete. With no base the tab is as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { bagTabTree } from '../../../../ui/select/bag-tree-view.js';
import { mockModel } from '../../../modules/inventory/bag-text.helpers.js';
import { makeCtx } from './helpers.js';

const treeOf = bases => bagTabTree({ ...mockModel(), ...(bases ? { bases } : {}) }, { reader: 'Rav' });
const folds = el => el.querySelectorAll('details.su-fold').filter(fold => !fold.className.includes('bag-sub'));

test('no base: no Left behind, no Base tag, and the tree has no extra fields', () => {
  installFakeDom();
  const tree = treeOf(null);
  assert.ok(tree.every(top => top.stacks === undefined && top.base === undefined), 'a place top has its name only');
  const el = bagTable({ tree }, makeCtx());
  assert.equal(el.querySelectorAll('.bag-left-behind').length, 0);
  assert.deepEqual(el.querySelectorAll('details.bag-tree').map(fold => fold.querySelector('.su-fold-title').textContent), ['Rav', 'Ys', 'Place › Bluewatch cottage', 'Place › North-Mire stable']);
});

test('a base shows first among the places, open, marked Base; the others sit in Left behind, shut', () => {
  installFakeDom();
  const tree = treeOf(['North-Mire stable']);
  assert.deepEqual(tree.filter(top => top.kind === 'asset').map(top => [top.place, top.base]), [['Bluewatch cottage', false], ['North-Mire stable', true]]);
  const sent = makeCtx();
  const el = bagTable({ tree }, { ...sent, onRemoveAll: stacks => sent.port.command('inventory.bagEdit', { table: { delete: stacks } }) });
  const top = el.querySelectorAll('details.su-fold').filter(fold => fold.className.includes('bag-l1')).map(fold => fold.querySelector('.su-fold-title').textContent);
  assert.deepEqual(top, ['Rav', 'Ys', 'Place › North-Mire stable', 'Left behind', 'Place › Bluewatch cottage'], 'people, the base, then Left behind with the rest');
  const base = el.querySelectorAll('details.bag-asset')[0];
  assert.deepEqual(base.querySelector('summary').querySelectorAll('.bag-tag').map(tag => tag.textContent), ['Base', 'here'], 'its own tags: Base first');
  const behind = el.querySelector('details.bag-left-behind');
  assert.equal(behind.open, false);
  assert.equal(behind.querySelector('summary .su-fold-count').textContent, '2');
  assert.equal(el.querySelectorAll('.bag-removeall').length, 1, 'one Remove all, for the place that is left behind');
});

test('Remove all asks once, Keep takes it back, Remove sends one table delete of the stacks left there', async () => {
  installFakeDom();
  const ctx = makeCtx();
  const el = bagTable({ tree: treeOf(['North-Mire stable']) }, { ...ctx, onRemoveAll: stacks => ctx.port.command('inventory.bagEdit', { table: { delete: stacks } }) });
  const row = el.querySelector('.bag-removeall');
  row.querySelector('.bag-ra-btn').click();
  assert.match(row.textContent, /Remove everything left at Bluewatch cottage\?/);
  assert.equal(ctx.sent.length, 0, 'asked, nothing sent');
  row.querySelector('.bag-ra-keep').click();
  assert.equal(row.querySelectorAll('.bag-ra-btn').length, 1);
  row.querySelector('.bag-ra-btn').click();
  row.querySelector('.bag-ra-yes').click();
  await Promise.resolve();
  assert.deepEqual(ctx.sent, [['inventory.bagEdit', { table: { delete: ['strings', 'cloak'] } }]]);
});

test('a refusal is said in the same line and the Remove can be tried again', async () => {
  installFakeDom();
  const el = bagTable({ tree: treeOf(['North-Mire stable']) }, { ...makeCtx(), onRemoveAll: async () => ({ ok: false, message: 'Spare bowstrings is a cast member\'s.' }) });
  const row = el.querySelector('.bag-removeall');
  row.querySelector('.bag-ra-btn').click();
  row.querySelector('.bag-ra-yes').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(row.querySelector('.bag-ra-say').textContent, /cast member/);
  assert.equal(row.querySelector('.bag-ra-yes').disabled, false);
});

test('the tab\'s worn row (withWorn) keeps what Left behind needs: each place\'s name, whether it is a base, and its stacks', async () => {
  const { withWorn } = await import('../../../../ui/select/bag-worn.js');
  const tree = withWorn(treeOf(['North-Mire stable']), 'a patched cloak', { reader: 'Rav', people: [] });
  assert.deepEqual(tree.filter(top => top.kind === 'asset').map(top => [top.place, top.base, top.stacks]), [['Bluewatch cottage', false, ['strings', 'cloak']], ['North-Mire stable', true, ['mule', 'net']]]);
});

test('each place fold has a Make my base tap, a base\'s says Not my base; both send one guarded bases edit and a refusal shows in the line', async () => {
  installFakeDom();
  const ctx = makeCtx();
  const onBase = (place, on) => ctx.port.command('inventory.bagEdit', { bases: [{ place, on }] });
  const none = bagTable({ tree: treeOf(null) }, { ...ctx, onBase });
  assert.deepEqual(none.querySelectorAll('.bag-bt-btn').map(b => b.textContent), ['Make my base', 'Make my base'], 'with no base, every place has one');
  none.querySelectorAll('.bag-bt-btn')[0].click();
  await Promise.resolve();
  assert.deepEqual(ctx.sent, [['inventory.bagEdit', { bases: [{ place: 'Bluewatch cottage', on: true }] }]]);
  const some = bagTable({ tree: treeOf(['North-Mire stable']) }, { ...ctx, onBase });
  assert.deepEqual(some.querySelectorAll('.bag-bt-btn').map(b => b.textContent), ['Not my base', 'Make my base']);
  some.querySelectorAll('.bag-bt-btn')[0].click();
  await Promise.resolve();
  assert.deepEqual(ctx.sent[1], ['inventory.bagEdit', { bases: [{ place: 'North-Mire stable', on: false }] }]);
  const full = bagTable({ tree: treeOf(['North-Mire stable']) }, { ...ctx, onBase: async () => ({ ok: false, message: 'Eight bases at most.' }) });
  full.querySelectorAll('.bag-bt-btn')[1].click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(full.querySelectorAll('.bag-bt-say')[1].textContent, /Eight bases/);
  assert.equal(full.querySelectorAll('.bag-bt-btn')[1].disabled, false);
  assert.equal(bagTable({ tree: treeOf(null) }, ctx).querySelectorAll('.bag-basetap').length, 0, 'no handler, no tap');
});

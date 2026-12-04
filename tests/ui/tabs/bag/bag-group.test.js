import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagGroup } from '../../../../ui/tabs/bag/bag-group.js';
import { bagView } from '../../../../ui/select/bag-groups.js';
import { makeCtx } from './helpers.js';

const bagRow = (stack, name, qty = 1, desc = '') => ({ stack, name, qty, desc });
const pack = {
  type: 'box', key: 'c-pack', title: 'Pack', count: 2, line: bagRow('pack', 'Pack', 1, 'a trapper pack'),
  rows: [bagRow('knife', 'Skinning knife', 1, 'new')],
  groups: [
    { type: 'box', key: 'c-food', title: 'Food sack', count: 1, line: bagRow('food', 'Food sack'), rows: [bagRow('oat', 'Oatcake rations', 4, 'days')], groups: [] },
  ],
};

test('a container is a folding group with its own line first, then what is inside, nested one level down', () => {
  installFakeDom();
  const fold = bagGroup(pack, 2, makeCtx());
  assert.equal(fold.tagName, 'DETAILS');
  assert.equal(fold.classList.contains('bag-l2'), true);
  assert.equal(fold.querySelector('summary .su-fold-title').textContent, 'Pack');
  assert.equal(fold.querySelector('summary .su-fold-count').textContent, '2');
  // (the fold below it: only the container inside it; its items are rows of that fold, and nothing is a fourth level)
  assert.deepEqual(fold.querySelectorAll('.bag-l3').map(inner => inner.querySelector('.su-fold-title').textContent), ['Food sack']);
  assert.equal(fold.querySelectorAll('.bag-l4').length, 0);
  assert.deepEqual(fold.querySelectorAll('.bag-row').map(row => row.querySelector('.bag-name').textContent), ['Pack', 'Skinning knife', 'Food sack', 'Oatcake rations']);
  assert.equal(fold.querySelector('.su-fold-body').children[0].classList.contains('bag-row'), true);
});

test('a folding group opens or closes as the reader left it on this device', () => {
  installFakeDom();
  const ctx = { ...makeCtx(), prefs: { getFold: key => key === 'bag.fold.c-pack', setFold: () => {} } };
  const fold = bagGroup(pack, 2, ctx);
  assert.equal(fold.hasAttribute('open'), false);
  assert.equal(bagGroup(pack, 2, makeCtx()).hasAttribute('open'), true);
});

test('a Left at place opens closed, and the other categories open', () => {
  installFakeDom();
  const view = bagView({ left: [{ place: 'Stray Oar', items: [{ stack: 'b', name: 'Blanket', qty: 2, desc: '' }] }], carried: [{ type: 'kind', kind: 'goods', rows: [{ stack: 'r', name: 'Rope', qty: 1 }] }] });
  assert.equal(bagGroup(view.left[0], 1, makeCtx()).hasAttribute('open'), false);
  assert.equal(bagGroup(view.carried.groups[0], 2, makeCtx()).hasAttribute('open'), true);
});

test('a people group draws each keepsake as a row that opens its details', () => {
  installFakeDom();
  const view = bagView({ equipment: [{ id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Bracer', description: 'left arm' }] }] });
  const opened = [];
  const fold = bagGroup(view.equipment.groups[0], 2, { ...makeCtx(), onOpen: row => opened.push(row.keep) });
  const keep = fold.querySelector('.bag-keep');
  keep.querySelector('.bag-open').click();
  assert.deepEqual(opened, [{ person: 'npc_sai', name: 'Bracer' }]);
});

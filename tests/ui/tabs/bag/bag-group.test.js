import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagGroup } from '../../../../ui/tabs/bag/bag-group.js';
import { bagView } from '../../../../ui/select/bag-groups.js';
import { makeCtx } from './helpers.js';

const bagRow = (stack, name, qty = 1, desc = '') => ({ stack, name, qty, desc });
const pack = {
  type: 'box', key: 'c-pack', title: 'Pack', count: 2, line: bagRow('pack', 'Pack', 1, 'a trapper pack'),
  groups: [
    { type: 'box', key: 'c-food', title: 'Food sack', count: 1, line: bagRow('food', 'Food sack'), groups: [{ type: 'kind', key: 'k-consumable', title: 'Use', count: 1, rows: [bagRow('oat', 'Oatcake rations', 4, 'days')] }] },
    { type: 'kind', key: 'k-equipment', title: 'Gear', count: 1, rows: [bagRow('knife', 'Skinning knife', 1, 'new')] },
  ],
};

test('a container is a folding group with its own line first, then what is inside, nested one level down', () => {
  installFakeDom();
  const fold = bagGroup(pack, 2, makeCtx());
  assert.equal(fold.tagName, 'DETAILS');
  assert.equal(fold.classList.contains('bag-l2'), true);
  assert.equal(fold.querySelector('summary .su-fold-title').textContent, 'Pack');
  assert.equal(fold.querySelector('summary .su-fold-count').textContent, '2');
  // (the fold below it: the nested container and the kind Gear; the kind Use inside the container is a fourth level, so it is rows)
  assert.deepEqual(fold.querySelectorAll('.bag-l3').map(inner => inner.querySelector('.su-fold-title').textContent), ['Food sack', 'Gear']);
  assert.equal(fold.querySelectorAll('.bag-l4').length, 0);
  assert.equal(fold.querySelector('.su-fold-body').children[0].classList.contains('bag-row'), true);
});

test('a folding group opens or closes as the reader left it on this device', () => {
  installFakeDom();
  const ctx = { ...makeCtx(), prefs: { getFold: key => key === 'bag.fold.c-pack', setFold: () => {} } };
  const fold = bagGroup(pack, 2, ctx);
  assert.equal(fold.hasAttribute('open'), false);
  assert.equal(bagGroup(pack, 2, makeCtx()).hasAttribute('open'), true);
});

test('a people group draws each keepsake with Take back', () => {
  installFakeDom();
  const view = bagView({ equipment: [{ id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Bracer', description: 'left arm' }] }] });
  const taken = [];
  const fold = bagGroup(view.equipment.groups[0], 2, { ...makeCtx(), onTakeBack: (person, name) => taken.push([person, name]) });
  const keep = fold.querySelector('.bag-keep');
  keep.querySelector('.bag-take').click();
  assert.deepEqual(taken, [['npc_sai', 'Bracer']]);
});

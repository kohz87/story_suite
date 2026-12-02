// The Bag tab as Bag v4 (H22): the same nesting as the Edit's preview, from the same text: one fold per owner with its tags, carriers and
// categories as bars at their level inside it ("bag +10", "mount +120", a stabled mount folded), rows indented by level with Edit and Drop
// (a keepsake with Take back), and a load chip per person.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { bagTabTree } from '../../../../ui/select/bag-tree-view.js';
import { mockModel } from '../../../modules/inventory/bag-text.helpers.js';
import { makeCtx } from './helpers.js';

const vm = () => ({
  tree: bagTabTree(mockModel(), { reader: 'Rav', newStacks: ['oat'] }),
  loads: [{ name: 'Rav', load: 32, limit: 40, base: 30, carriers: [{ name: 'Leather pack', carry: 10 }], level: 'normal' }, { name: 'Ys', load: 151, limit: 150, base: 30, carriers: [{ name: 'Brown mare', carry: 120 }], level: 'over' }],
});

test('the tree view keeps each row\'s stack or keepsake, and each carrier\'s own stack', () => {
  const tree = bagTabTree(mockModel(), { reader: 'Rav', newStacks: ['oat'] });
  assert.deepEqual(tree.map(top => [top.title, top.count]), [['Carried', 5], ['Equipment › Rav', 3], ['Equipment › Ys', 3], ['Assets › Bluewatch cottage', 2], ['Assets › North-Mire stable', 1]]);
  const pack = tree[0].subs[0];
  assert.deepEqual([pack.title, pack.stack, pack.carrier, pack.subs[0].rows[0].stack, pack.subs[0].rows[0].isNew], ['Leather pack', 'pack', { kind: 'bag', carry: 10 }, 'oat', true]);
  assert.deepEqual(tree[2].rows[0].keep, { person: 'npc_ys', name: 'Herb satchel' });
  assert.equal(bagTabTree(null), null);
});

test('the tab draws the owners, the bars at their level with their tags, the rows indented, and a chip per person', () => {
  installFakeDom();
  const el = bagTable(vm(), makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-tree').map(fold => fold.querySelector('.su-fold-title').textContent), ['Carried', 'Equipment › Rav', 'Equipment › Ys', 'Assets › Bluewatch cottage', 'Assets › North-Mire stable']);
  assert.deepEqual(el.querySelectorAll('details.bag-tree > summary .bag-tag').map(tag => tag.textContent), ['base 30', 'not here', 'here']);
  const bars = el.querySelectorAll('details.bag-sub > summary');
  assert.deepEqual(bars.map(bar => [bar.getAttribute('style'), bar.querySelector('.bag-sub-title').textContent, bar.querySelector('.bag-tag')?.textContent ?? '']),
    [['--lv:1', 'Leather pack', 'bag +10'], ['--lv:2', 'Food', ''], ['--lv:1', 'Brown mare', 'mount +120'], ['--lv:1', 'Grey mule', 'mount +50, stabled']]);
  assert.equal(el.querySelectorAll('details.bag-sub').at(-1).open, false, 'a stabled mount starts folded');
  const oat = el.querySelector('.bag-row[data-stack="oat"]');
  assert.equal(oat.style.getPropertyValue('--lv'), '2');
  assert.ok(oat.className.includes('bag-new'));
  assert.equal(el.querySelector('.bag-keep .bag-take').textContent, 'Take back');
  assert.deepEqual(el.querySelectorAll('.bt-who').map(chip => [chip.textContent, chip.dataset.level]), [['Rav 32 / 4030 + pack 10', 'normal'], ['Ys 151 / 15030 + mare 120', 'over']]);
});

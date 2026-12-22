// The Bag tab as Bag v4 (H22): the same nesting as the Edit's preview, from the same text: one fold per owner with its tags, carriers and
// categories as bars at their level inside it ("bag 7 / 10", "mount 21 / 120", a stabled mount folded), rows indented by level that open their
// details when tapped, with their rarity and armour or shield tags (H26), and a load chip per person.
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
  assert.deepEqual(tree.map(top => [top.title, top.count]), [['Rav', 8], ['Ys', 3], ['Place › Bluewatch cottage', 2], ['Place › North-Mire stable', 1]]);
  const pack = tree[0].subs[1];
  assert.deepEqual([pack.title, pack.stack, pack.carrier, pack.subs[0].rows[0].stack, pack.subs[0].rows[0].isNew], ['Leather pack', 'pack', { kind: 'bag', carry: 10 }, 'oat', true]);
  assert.deepEqual([tree[1].subs[0].title, tree[1].subs[0].rows[0].keep], ['Equipment', { person: 'npc_ys', name: 'Herb satchel' }]);
  assert.deepEqual(tree[0].subs.map(sub => sub.title), ['Equipment', 'Leather pack'], 'what they wear, then their bags and mounts');
  assert.equal(bagTabTree(null), null);
});

test('the tab draws the owners, the bars at their level with their tags, the rows indented, and a chip per person', () => {
  installFakeDom();
  const el = bagTable(vm(), makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-tree').map(fold => fold.querySelector('.su-fold-title').textContent), ['Rav', 'Ys', 'Place › Bluewatch cottage', 'Place › North-Mire stable']);
  assert.deepEqual(el.querySelectorAll('details.bag-tree > summary .bag-tag').map(tag => tag.textContent), ['base 30', 'not here', 'here']);
  const bars = el.querySelectorAll('details.bag-sub > summary');
  assert.deepEqual(bars.map(bar => [bar.getAttribute('style'), bar.querySelector('.bag-sub-title').textContent, bar.querySelector('.bag-tag')?.textContent ?? '']),
    [['--lv:1', 'Equipment', ''], ['--lv:1', 'Leather pack', 'bag 7 / 10'], ['--lv:2', 'Food', ''], ['--lv:1', 'Equipment', ''], ['--lv:1', 'Brown mare', 'mount 21 / 120'], ['--lv:1', 'Grey mule', 'mount 1 / 50, stabled']]);
  assert.equal(el.querySelectorAll('details.bag-sub').at(-1).open, false, 'a stabled mount starts folded');
  const oat = el.querySelector('.bag-row[data-stack="oat"]');
  assert.equal(oat.style.getPropertyValue('--lv'), '2');
  assert.ok(oat.className.includes('bag-new'));
  assert.equal(el.querySelector('.bag-keep .bag-label').textContent, 'Herb satchel');
  assert.equal(el.querySelectorAll('.bag-take, .bag-drop, .bag-edit').length, 0, 'no buttons on a row but its name');
  assert.deepEqual(el.querySelectorAll('.bt-who').map(chip => [chip.textContent, chip.dataset.level]), [['Rav 32 / 4030 + pack 10', 'normal'], ['Ys 151 / 15030 + mare 120', 'over']]);
});

test('a row carries its rarity, what the game reads it as when worn or held, and where it is; the tab shows them as tags', () => {
  installFakeDom();
  const model = mockModel();
  model.items.find(item => item.stack === 'bow').rarity = 'uncommon';
  model.items.push({ ...model.items.find(item => item.stack === 'wool'), stack: 'coat', def: 'story/coat', defId: 'story/coat', name: 'Boiled leather armour', desc: 'scuffed' });
  model.items.push({ ...model.items.find(item => item.stack === 'salt'), stack: 'mail', def: 'story/mail', defId: 'story/mail', name: 'Spare mail shirt' });
  model.people[0].keepsakes.push({ name: 'Oak buckler', description: 'fine' });
  const tree = bagTabTree(model, { reader: 'Rav' });
  const rav = tree.find(top => top.title === 'Rav').subs.find(sub => sub.title === 'Equipment').rows;
  assert.deepEqual(rav.map(row => [row.name, row.rarity, row.role, row.where]), [
    ['Coarse dockworker woolens', null, null, 'Rav › Equipment'], ['Horn-nocked yew bow', 'uncommon', null, 'Rav › Equipment'],
    ['Skinning knife', null, null, 'Rav › Equipment'], ['Boiled leather armour', null, 'armour', 'Rav › Equipment']]);
  assert.equal(tree[0].rows.find(row => row.name === 'Spare mail shirt').role, null, 'carried, not worn: the game does not read it');
  const ys = tree.find(top => top.title === 'Ys').subs[0].rows.find(row => row.name === 'Oak buckler');
  assert.deepEqual([ys.rarity, ys.role], ['uncommon', 'shield'], 'a keepsake: its rarity word, its name');
  const el = bagTable({ tree }, makeCtx());
  assert.deepEqual(el.querySelectorAll('.bag-gtag').map(tag => tag.textContent), ['uncommon', 'armour', 'uncommon', 'shield']);
});

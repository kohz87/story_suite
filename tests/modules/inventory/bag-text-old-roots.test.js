// Bag text copied before the Bag was grouped by person ([Carried], [Equipment > person], [Carried > bag]) still reads and saves what it
// always did: the same Bag, the same changes, the same payloads (the expected payloads are the ones this file's cases made before the new layout).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { mockModel, richModel, ctxOf } from './bag-text.helpers.js';
import { OLD_MOCK_TEXT, OLD_RICH_TEXT } from './bag-text-old.helpers.js';

function plan(change, model = mockModel(), old = OLD_MOCK_TEXT) {
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(old), ctxOf(model));
}
const without = (text, line) => text.replace(`${line}\n`, '');

test('the old text of a Bag saves no changes, with the old roots read as the same groups', () => {
  for (const [model, old] of [[mockModel(), OLD_MOCK_TEXT], [richModel(), OLD_RICH_TEXT]]) {
    const same = plan(text => text, model, old);
    assert.deepEqual([same.errors, same.payload, same.mounts], [[], null, []]);
  }
  assert.equal(plan(text => text.replace('[Carried > Leather pack > Food]', '[Carried>Leather pack>Food]')).payload, null);
});

test('old text: moves between Carried, a pack, a mare, Equipment, a companion and an asset', () => {
  const into = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Brass shears and sewing roll | 1 |', 'Brass shears and sewing roll | 1 |\nCrock of salt and spices | 1 |'));
  assert.deepEqual(into.payload.moves, [{ stack: 'salt', to: 'carried', container: 'pack' }]);
  const off = plan(text => without(text, 'Saddlebags | 1 |').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nSaddlebags | 1 |'));
  assert.deepEqual(off.payload.moves, [{ stack: 'bags', to: 'carried', container: '' }]);
  const given = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Herb satchel | 1 | her own', 'Herb satchel | 1 | her own\nCrock of salt and spices | 1 |'));
  assert.deepEqual(given.payload.moves, [{ stack: 'salt', to: 'give', person: 'npc_ys' }]);
  const worn = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Skinning knife | 1 | belt', 'Skinning knife | 1 | belt\nCrock of salt and spices | 1 |'));
  assert.deepEqual(worn.payload.moves, [{ stack: 'salt', to: 'worn' }]);
});

test('old text: carriers made, moved, lent, renamed and numbered under the old roots', () => {
  const made = plan(text => `${without(text, 'Crock of salt and spices | 1 |')}\n\n[Carried > Belt pouch]\nCrock of salt and spices | 1 |\nFlint | 1`);
  assert.deepEqual(made.payload.containers, { add: [{ ref: 'c1', name: 'Belt pouch', carry: 2, mount: false }] });
  const mount = plan(text => `${text}\n\n[Equipment > Ys > Old Bess | 40]\nTent | 1`);
  assert.deepEqual(mount.payload.containers, { add: [{ ref: 'c1', name: 'Old Bess', carry: 40, mount: false }] }, 'a name with no mount word is a bag (a change from the old layout, owner: Bundle | 10 is a bag)');
  assert.equal(plan(text => `${text}\n\n[Equipment > Ys > Old Bess the mare | 40]\nTent | 1`).payload.containers.add[0].mount, true);
  const stabled = plan(text => text.replace('[Equipment > Ys > Brown mare | 120]', '[Assets > North-Mire stable > Brown mare | 120]'));
  assert.deepEqual(stabled.payload, { moves: [{ stack: 'mare', to: 'left', place: 'North-Mire stable' }] });
  const yours = plan(text => text.replace('[Assets > North-Mire stable > Grey mule | 50]', '[Equipment > Rav > Grey mule | 50]'));
  assert.deepEqual(yours.payload, { moves: [{ stack: 'mule', to: 'carried', container: '' }] });
  const lent = plan(text => text.replace('[Carried > Leather pack | 10]', '[Equipment > Ys > Leather pack | 10]').replace('[Carried > Leather pack > Food]', '[Equipment > Ys > Leather pack > Food]'));
  assert.deepEqual(lent.payload, { moves: [{ stack: 'pack', to: 'carried', container: '', owner: 'npc_ys' }] });
  const renamed = plan(text => text.replace('[Carried > Leather pack | 10]', '[Carried > Rucksack | 10]').replace('[Carried > Leather pack > Food]', '[Carried > Rucksack > Food]'));
  assert.deepEqual(renamed.payload, { table: { add: [], edit: [{ stack: 'pack', name: 'Rucksack' }], delete: [] } });
  const bigger = plan(text => text.replace('[Carried > Leather pack | 10]', '[Carried > Leather pack | 12]'));
  assert.deepEqual(bigger.payload, { carriers: { set: [{ stack: 'pack', carry: 12 }] } });
});

test('old text: a number on Equipment is the limit, keepsakes are taken back out of Equipment', () => {
  assert.deepEqual(plan(text => text.replace('[Equipment > Ys | 30]', '[Equipment > Ys | 40]')).payload, { limits: [{ owner: 'npc_ys', value: 40 }] });
  assert.deepEqual(plan(text => text.replace('[Equipment > Rav]', '[Equipment > Rav | 45]')).payload, { limits: [{ owner: 'party', value: 45 }] });
  assert.equal(plan(text => text.replace('[Equipment > Ys | 30]', '[Equipment > Ys]')).payload, null, 'the default as it was');
  const back = plan(text => without(text, 'Herb satchel | 1 | her own').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nHerb satchel | 1 | her own'));
  assert.deepEqual(back.payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel' }] });
  assert.deepEqual(plan(text => without(text, 'Herb satchel | 1 | her own')).payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', remove: true }] });
});

test('old text: Belongings is Equipment, and a limit written on Carried is still refused', () => {
  assert.equal(plan(text => text.replace('[Equipment > Ys | 30]', '[Belongings > Ys | 30]')).payload, null);
  assert.match(plan(text => text.replace('[Carried]', '[Carried | 30]')).errors[0].message, /^Line 1: Carried takes no number/);
});

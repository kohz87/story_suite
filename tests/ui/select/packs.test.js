import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPacks } from '../../../ui/select/packs.js';
import { selectSettings } from '../../../ui/select/settings.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { SETTINGS_SHAPE } from '../../../ui/contract/settings.js';

const LIST = [{ id: 'ersveil', name: 'Ersveil (open world)', version: '2.9.6', author: 'Raven', enabled: true, counts: { places: 320, cast: 12 }, hasStart: false, extras: [], missing: [], problem: '' }];
const SETUP = [
  { module: 'favour', packId: 'ersveil', definition: { name: 'Court favour', state: {} }, pinned: true, status: 'Enabled' },
  { module: 'guild', packId: 'ersveil', definition: { name: 'Guild membership', state: {} }, pinned: false, available: true, status: 'Ready' },
  { module: 'debt', packId: 'chat', pinned: true, definition: { name: 'Chapel debt', state: { a: {}, b: {}, c: {} }, show: { card: true } } },
];

test('the installed packs and this chat\'s data modules come from the live answers', () => {
  const vm = selectPacks({ list: LIST, setup: SETUP });
  assert.deepEqual(vm.rows.map(p => [p.id, p.name, p.version, p.kind, p.use, p.on]), [['ersveil', 'Ersveil (open world)', '2.9.6', 'pack', 'switch', true]]);
  assert.match(vm.rows[0].detail, /320 places.*12 cast.*by Raven/);
  assert.deepEqual(vm.trackers.rows.map(r => [r.id, r.on, r.locked, r.own, r.canEdit]), [['favour', true, true, false, false], ['guild', false, false, false, false], ['debt', true, true, true, true]]);
  assert.equal(vm.trackers.rows[2].desc, '3 fields · shown in You');
  assert.deepEqual([vm.trackers.count, vm.trackers.cap, vm.trackers.canAdd], [2, 28, true]);
});

test('a pack tracker says "shown in You" from this chat\'s switch; one drawn on the card only never does', () => {
  const rows = inYou => selectPacks({ list: LIST, setup: SETUP, inYou }).trackers.rows;
  assert.equal(rows({}).find(r => r.id === 'favour').desc, '0 fields · shown in You');
  assert.equal(rows({ favour: false }).find(r => r.id === 'favour').desc, '0 fields');
  const chip = { module: 'rank', packId: 'ersveil', pinned: true, definition: { name: 'Rank', state: {}, screens: [{ mounts: ['card'], layout: {} }] } };
  assert.equal(selectPacks({ list: LIST, setup: [chip] }).trackers.rows[0].desc, '0 fields');
});

test('a pack that cannot be used says why, and no answers give an empty page', () => {
  assert.match(selectPacks({ list: [{ ...LIST[0], problem: 'Too new', enabled: false }] }).rows[0].problem, /Not usable: Too new/);
  assert.deepEqual(selectPacks(null), { rows: [], trackers: { rows: [], count: 0, cap: 28, canAdd: true } });
});

test('Settings carries the Packs view-model to the contract shape; Packs is not a Settings section', () => {
  const vm = selectSettings({ features: [], packsAnswers: { list: LIST, setup: SETUP } });
  assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
  assert.equal(vm.sections.find(s => s.id === 'packs'), undefined);
  assert.equal(vm.packs.rows.length, 1);
});

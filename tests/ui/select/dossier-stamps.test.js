// The dossier's dates from stored records: memory dates, replies and values from NPC State's memory stamps (none without a stamp) and the meter changes' replies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDossier } from '../../../ui/select/dossier.js';
import { DOSSIER_SHAPE } from '../../../ui/contract/dossier.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { normalizeName } from '../../../modules/people/core/core-text-parts/clean.js';

const OLD = 'Astra paid five silver and signed the Guild roll.';
const NEW = 'Astra brought both pairs of bog-hound ears back.';
const UNDATED = 'Met before the stamps existed.';
const DOSSIER = {
  id: 'np_pella', name: 'Pella', gender: 'Female', lifeState: 'alive', lastSeenTurn: 41,
  memories: [UNDATED, OLD, NEW],
  memoryStamps: { [normalizeName(OLD)]: { m: 3, d: 'Oct 1, 08:45' }, [normalizeName(NEW)]: { m: 6, d: 'Oct 1, 11:00', s: 'r6' } },
  fieldChangeMessages: { mood: 5, location: 4 },
};
const METERS = { recent: [
  { at: 'r6', n: 6, date: 'Oct 1, 11:00', mv: { trust: 2 }, held: false, why: 'you brought both pairs of ears back' },
  { at: 'r4', n: 4, date: 'Oct 1, 09:30', ask: { trust: 2 }, held: true, note: 'on duty, so one step is all it moves', why: 'you tried to hurry the clerk' },
  { at: 2, date: 'Oct 1, 08:30', ask: { desire: 1 }, held: true, note: 'too soon after meeting' },
] };

test('memories show the stamp\'s story date and reply, newest first; one without a stamp shows no date and no Day link', () => {
  const vm = selectDossier({ dossier: DOSSIER });
  assert.deepEqual(vm.past, [
    { date: 'Oct 1, 11:00', text: NEW, dayRef: 'Oct 1, 11:00', reply: 6 },
    { date: 'Oct 1, 08:45', text: OLD, dayRef: 'Oct 1, 08:45', reply: 3 },
    { date: '', text: UNDATED, dayRef: null },
  ]);
  assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
});

test('a stamp with a reply but no date gives the reply only; a broken stamp gives nothing', () => {
  const vm = selectDossier({ dossier: { ...DOSSIER, memories: [OLD, NEW], memoryStamps: { [normalizeName(OLD)]: { m: 2 }, [normalizeName(NEW)]: { m: 'x', d: 'Oct 9' } } } });
  assert.deepEqual(vm.past, [{ date: '', text: NEW, dayRef: null }, { date: '', text: OLD, dayRef: null, reply: 2 }]);
});

test('meter changes carry their reply and, when held back, why it moved less', () => {
  const vm = selectDossier({ dossier: DOSSIER, meters: METERS });
  assert.deepEqual(vm.changes.map(c => [c.meter, c.delta, c.reply, c.heldBack, c.why, c.note]), [
    ['trust', 2, 6, false, 'you brought both pairs of ears back', undefined],
    ['trust', 2, 4, true, 'you tried to hurry the clerk', 'on duty, so one step is all it moves'],
    ['desire', 1, undefined, true, 'too soon after meeting', undefined],
  ]);
  assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
});

test('a memory\'s value is the moves saved on its stamp, never the meter rows of the same reply; without saved moves there is none', () => {
  const stamps = { [normalizeName(OLD)]: { m: 6, v: [{ meter: 'affection', amount: 1 }, { meter: 'hunger', amount: -2 }] }, [normalizeName(NEW)]: { m: 6 } };
  const vm = selectDossier({ dossier: { ...DOSSIER, memories: [OLD, NEW], memoryStamps: stamps }, meters: METERS, cast: { bars: [{ id: 'hunger', label: 'Belly', value: 4 }] } });
  assert.deepEqual(vm.past.map(m => m.value), [undefined, 'Affection +1 · Belly -2']);
  assert.deepEqual(checkShape(vm, DOSSIER_SHAPE), []);
});

test('npc.next\'s step is the stage\'s place on the ladder; before the first rung there is none', () => {
  const next = { rank: 'Bonded', step: { at: 3, of: 5 }, next: null };
  assert.deepEqual(selectDossier({ dossier: DOSSIER, next }).stage, { now: 'Bonded', next: null, needs: null, at: 3, of: 5 });
  assert.deepEqual(selectDossier({ dossier: DOSSIER, next: { rank: null, step: { at: 0, of: 5 }, next: null } }).stage, { now: '', next: null, needs: null });
});

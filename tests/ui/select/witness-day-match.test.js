// A person's Past skips the witnessed lines of a day NPC State stamped a memory on, whatever the two date forms (3 Dec: NPC State stamps
// "November 16", the Journal dates "CY 609, November 16", and a dossier showed both).
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDossier } from '../../../ui/select/dossier.js';
import { normalizeName } from '../../../modules/people/core/core-text-parts/clean.js';

const dossier = d => ({ id: 'np_sai', name: 'Sai', gender: 'Female', lifeState: 'alive', memories: ['Dropped the watcher.'], memoryStamps: { [normalizeName('Dropped the watcher.')]: { m: 40, d } } });
const shown = (d, date) => selectDossier({ dossier: dossier(d), witnessed: [{ date, text: 'The party gains a key.' }] }).past.map(item => item.text);

test('the same day in two forms: the witnessed line is left out', () => {
  assert.deepEqual(shown('November 16', 'CY 609, November 16'), ['Dropped the watcher.']);
  assert.deepEqual(shown('November 16, 04:10 pm', 'CY 609, November 16'), ['Dropped the watcher.']);
});

test('another day stays, a clock time never matches a day', () => {
  assert.deepEqual(shown('November 1', 'CY 609, November 16'), ['Dropped the watcher.', 'The party gains a key.']);
  assert.deepEqual(shown('November 1, 08:16', 'November 16'), ['Dropped the watcher.', 'The party gains a key.']);
});

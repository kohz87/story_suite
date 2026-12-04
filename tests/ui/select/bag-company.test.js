// The Bag's Edit model lists only the people travelling with you, never someone merely present (owner, 2 Dec: a foe showed up in the Bag).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSelectors } from '../../../ui/select/build.js';

test('the Bag Edit model is asked with the travelling company, not everyone present', () => {
  const asked = [];
  const answers = {
    'people.list': [{ id: 'npc_foe', name: 'Haldvar', present: true, lifeState: 'alive' }, { id: 'npc_ys', name: 'Ys', present: true, lifeState: 'alive' }],
    'people.travelling': [{ id: 'npc_ys', name: 'Ys', present: true }],
    'inventory.items': [],
  };
  const read = (name, args) => { if (name === 'inventory.bagEdit') { asked.push(args); return null; } return answers[name] ?? null; };
  buildSelectors(() => ({ name1: 'Rav' })).bag(read);
  assert.deepEqual(asked, [{ people: [{ id: 'npc_ys', name: 'Ys' }] }]);
});

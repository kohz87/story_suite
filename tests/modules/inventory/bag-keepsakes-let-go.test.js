// Several of a companion's keepsakes let go in one Bag Edit (owner, 3 Dec: three of Ys's old clothes deleted, two came back on a reload):
// replay takes every one of them out, not only the last, so a rebuild and a reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, kept, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const YS = { id: 'npc_ys000001', name: 'Ys', withYou: true };
const OLD = ['Russet wool shift', 'Belted frieze tunic', 'Knitted stockings'];

test('three keepsakes deleted in one Save stay gone after a rebuild and a reload', async t => {
  const host = await fresh(t);
  await host.send('Dress.', reply('Dressed.', ['+ item Rope x3']));
  await writePeople(host, [{ ...YS, keepsakes: [...OLD, 'Hooded grey shawl'].map(name => ({ name, description: '' })) }]);
  const people = [{ id: YS.id, name: YS.name }];
  const model = host.sdk.query('inventory.bagEdit', { people });
  const start = bagText(model, { reader: 'Rav' });
  const edited = start.text.split('\n').filter(line => !OLD.some(name => line.startsWith(`${name} |`))).join('\n');
  const plan = planBagText(model, start, edited, { reader: 'Rav', people: model.people });
  assert.equal(plan.payload.takeBack.length, 3);
  assert.equal((await host.sdk.command('inventory.bagEdit', plan.payload)).ok, true);
  assert.deepEqual(kept(host, 'Ys').map(([name]) => name), ['Hooded grey shawl']);
  const live = JSON.stringify(host.head().domains);
  host.store.rebuild();
  assert.equal(JSON.stringify(host.head().domains), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.deepEqual(kept(cold, 'Ys').map(([name]) => name), ['Hooded grey shawl'], 'a reload equals live');
});

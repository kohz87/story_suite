// The Edit's preview against the Save, in a real chat (made-up names): the load the preview says is the load once saved, for a weighted line or bag renamed onto
// a name used before, a deleted thing's name written again, a renamed or new thing's default by its name, a weight taken off, and a thing given as a keepsake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, same, stacksNamed, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const LINES = ['+ item Bathtub | weight: 30', '+ item Rope x2', '+ item Anvil | weight: 20', '+ item Iron Sword | kind: weapon', '+ item Tin chest | kind: bag | weight: 7', '+ item Pear | in: Tin chest'];

async function story(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['+ coin 1']));
  await writePeople(host, [WREN]);
  await host.send('Go.', reply('Loaded.', LINES));
  return host;
}
// Saves `edits` ([from, to]) as one Save → the preview's loads and the chat's.
async function save(host, ...edits) {
  const model = host.sdk.query('inventory.bagEdit', { people: [{ id: WREN.id, name: WREN.name }] });
  const start = bagText(model, { reader: 'Marlow' });
  const text = edits.reduce((now, [from, to]) => { assert.ok(now.includes(from), `${from}\n${now}`); return now.replace(from, to); }, start.text);
  const plan = planBagText(model, start, text, { reader: 'Marlow', people: model.people });
  assert.deepEqual(plan.errors, []);
  const said = textLoads(plan.parsed, model, 'Marlow').map(row => row.load);
  const answer = await host.sdk.command('inventory.bagEdit', plan.payload);
  assert.equal(answer.ok, true, answer.message);
  assert.deepEqual(said, host.sdk.query('inventory.loads').map(row => row.load), 'the preview says what the Save gives');
  return said;
}
const weightOf = (host, name) => host.head().domains.inventory.defs[stacksNamed(host, name)[0].def].weight;

test('a weighted line renamed onto a name used before keeps its weight', async t => {
  const host = await story(t);
  await save(host, ['Rope | 2 |\n', '']);
  const before = host.sdk.query('inventory.loads')[0].load;
  assert.equal((await save(host, ['Bathtub | 1 |', 'Rope | 1 |']))[0], before);
  assert.equal(weightOf(host, 'Rope'), 30);
  await same(t, host, 'renamed');
});

test('so does a weighted bag; one with none takes the weight that name has', async t => {
  const host = await story(t);
  await save(host, ['Anvil | 1 | | weight: 20\n', '']);
  await save(host, ['> Tin chest', '> Anvil']);
  assert.equal(weightOf(host, 'Anvil'), 7);
  await same(t, host, 'a bag renamed');
  await save(host, ['Bathtub | 1 | | weight: 30\n', '']);
  await save(host, ['Rope | 2 |', 'Bathtub | 2 |']);
  assert.equal(weightOf(host, 'Bathtub'), 30);
});

for (const [label, ...edits] of [
  ['a renamed sword, goods and paper', ['Iron Sword', 'Old Sword'], ['Rope | 2 |', 'Travel permit | 2 |']],
  ['new things by their names', ['Rope | 2 |', 'Rope | 2 |\nHand axe | 2 |\nTravel permit | 1 |\nSteel dagger | 1 |\nBell | 3 | | weight: 4']],
  ['a new bag, one in another', ['Rope | 2 |', 'Rope | 2 |\n\n[Inventory > Marlow > Canvas satchel | 10]\nBell | 1 |\n\n[Inventory > Marlow > Canvas satchel > Pouch | 2]\nPin | 1 |']],
  ['a weight taken off', ['Bathtub | 1 | | weight: 30', 'Bathtub | 1 |']],
  ['a weight taken off with a new name', ['Bathtub | 1 | | weight: 30', 'Washtub | 1 |']],
  ['given as a keepsake', ['Bathtub | 1 | | weight: 30\n', ''], ['[Inventory > Wren > Equipment]', '[Inventory > Wren > Equipment]\nBathtub | 1 | | weight: 30']],
  ['put in their Inventory', ['Bathtub | 1 | | weight: 30\n', ''], ['[Inventory > Wren | 30]', '[Inventory > Wren | 30]\nBathtub | 1 | | weight: 30']],
]) {
  test(`the preview is the Save: ${label}`, async t => { await save(await story(t), ...edits); });
}

test('a deleted name written again weighs what it did; taken off with that name, its default', async t => {
  const host = await story(t);
  await save(host, ['Bathtub | 1 | | weight: 30\n', '']);
  await save(host, ['Rope | 2 |', 'Rope | 2 |\nBathtub | 1 |']);
  assert.equal(weightOf(host, 'Bathtub'), 30);
  await save(host, ['Bathtub | 1 | | weight: 30\n', '']);
  await save(host, ['Anvil | 1 | | weight: 20', 'Bathtub | 1 |']);
  assert.equal(weightOf(host, 'Bathtub'), undefined);
  await same(t, host, 'again');
});

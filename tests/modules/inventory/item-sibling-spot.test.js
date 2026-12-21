// `+ item X | from: <a sibling spot of the scene's place>` (owner, Dec): the scene is "Bluewatch / Quay" and the thing was left at "Bluewatch / Stray Oar",
// two spots of one town. It is near, so the line takes it (rule mark `itemSibling`); another town stays out of reach; an older reply refuses as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, same } from './bag-flow.helpers.js';

const rows = host => {
  const inv = host.head().domains.inventory;
  return Object.values(inv.stacks).map(stack => [inv.defs[stack.def].name, stack.qty, stack.place ?? '']).sort((a, b) => a[0].localeCompare(b[0]));
};
const refused = host => host.turn.problems().map(row => row.reason).filter(text => /out of reach/.test(text));
async function left(t) {
  const host = await fresh(t);
  await host.send('Drink.', reply('You sit in the inn.', ['~ place Bluewatch / Stray Oar | kind: inn | region: Downs', '+ item Wool Blanket | left at: Bluewatch / Stray Oar', '+ item Oil Lamp | left at: Bluewatch / Stray Oar']));
  return host;
}

test('a thing left at one spot of a town is taken from a sibling spot of the same town', async t => {
  const host = await left(t);
  await host.send('Quay.', reply('You walk down to the quay.', ['~ place Bluewatch / Quay']));
  await host.send('Fetch.', reply('A boy brings the blanket.', ['+ item Wool Blanket | from: Bluewatch / Stray Oar']));
  assert.deepEqual(refused(host), []);
  assert.deepEqual(rows(host), [['Oil Lamp', 1, 'Bluewatch / Stray Oar'], ['Wool Blanket', 1, '']], 'carried now; the lamp still lies at the inn');
  await same(t, host, 'sibling spot');
});

test('another town, or the town itself named as a spot of another, stays out of reach', async t => {
  const host = await left(t);
  await host.send('Away.', reply('You ride to Hill Cave.', ['~ place Hill Cave | kind: cave | region: Downs']));
  await host.send('Fetch.', reply('You wish for the blanket.', ['+ item Wool Blanket | from: Bluewatch / Stray Oar']));
  assert.equal(refused(host).length, 1);
  assert.deepEqual(rows(host)[1], ['Wool Blanket', 1, 'Bluewatch / Stray Oar']);
});

test('an older reply (no mark) refuses it as before', async t => {
  const host = await left(t);
  await host.send('Quay.', reply('You walk down to the quay.', ['~ place Bluewatch / Quay']));
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('itemSibling')) names.splice(names.indexOf('itemSibling'), 1);
    return setRuleMarks(index, names);
  };
  await host.send('Fetch.', reply('A boy brings the blanket.', ['+ item Wool Blanket | from: Bluewatch / Stray Oar']));
  assert.equal(refused(host).length, 1);
  assert.deepEqual(rows(host)[1], ['Wool Blanket', 1, 'Bluewatch / Stray Oar']);
  await same(t, host, 'older reply');
});

// A weight written in the Bag's Edit, in a real chat (made-up names): the Bag shows it back, the load follows, a pack or story weight goes back to the default, a
// new line has it, a bad one refuses the whole Save, and replay equals live through a reload, a swipe and back, a Re-read and deletes of earlier replies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, indexOf } from './bag-flow.helpers.js';
import { story, planned, save, same, stack, load } from './cartload.helpers.js';

const LINES = ['+ item Bathtub | weight: 30', '+ item Rope x2', '+ item Bell | kind: weapon'];
const defOf = (host, name) => { const { defs } = host.head().domains.inventory; return defs[stack(host, name)?.def]; };
const swap = (from, to) => text => { assert.ok(text.includes(from), `${from}\n${text}`); return text.replace(from, to); };

test('typed, changed and taken off: the definition, the load and the text read back', async t => {
  const host = await story(t, LINES);
  assert.ok(planned(host).text.includes('Bathtub | 1 | | weight: 30'), 'the narrator\'s own weight is written out');
  const before = load(host);
  await save(host, swap('Rope | 2 |', 'Rope | 2 | hemp | weight: 6'));
  assert.deepEqual([defOf(host, 'Rope').weight, load(host) - before], [6, 10]);
  assert.ok(planned(host).text.includes('Rope | 2 | hemp | weight: 6'));
  assert.equal(planned(host).plan.payload, null, 'an untouched Save changes nothing');
  await save(host, swap('Bathtub | 1 | | weight: 30', 'Bathtub | 1 |'));
  assert.equal(Object.hasOwn(defOf(host, 'Bathtub'), 'weight'), false);
  assert.equal(load(host) - before, 10 - 29);
  await save(host, text => swap('Rope | 2 | hemp | weight: 6', 'Cord | 3 | hemp | weight: 2\nAnvil | 1 | | weight: 50')(text));
  assert.deepEqual([defOf(host, 'Cord').weight, defOf(host, 'Anvil').weight], [2, 50]);
  await same(t, host, 'saved');
});

test('the command holds a weight to 0..99 and refuses the whole Save', async t => {
  const host = await story(t, LINES);
  const live = JSON.stringify(host.head().domains.inventory);
  for (const weight of [100, -1, 1.5, '6']) {
    const answer = await host.sdk.command('inventory.bagEdit', { table: { edit: [{ stack: stack(host, 'Rope').id, qty: 5, weight }] } });
    assert.equal(answer.ok, false, String(weight));
  }
  assert.equal(JSON.stringify(host.head().domains.inventory), live);
});

for (const [label, change, name, weight] of [
  ['a line that stands alone', swap('Rope | 2 |', 'Rope | 2 | | weight: 6'), 'Rope', 6],
  ['a Save judged whole (a rename with it)', swap('Rope | 2 |', 'Cord | 2 | | weight: 6'), 'Cord', 6],
  ['a weight taken off', swap('Bathtub | 1 | | weight: 30', 'Bathtub | 1 |'), 'Bathtub', undefined],
]) {
  test(`replay equals live: ${label}`, async t => {
    const host = await story(t, LINES);
    await host.send('Rest.', reply('Rested.', ['+ coin 1']));
    await host.send('Walk.', reply('Walked.', ['+ coin 1']));
    await save(host, change);
    await same(t, host, 'saved');
    const last = host.ctx.chat.length - 1;
    await host.swipe(reply('Other.', ['+ coin 2']));
    await same(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    await same(t, host, 'swiped back');
    assert.equal(defOf(host, name).weight, weight);
    assert.equal((await host.turn.reread(indexOf(host, 'Loaded.'))).ok, true);
    await same(t, host, 're-read');
    assert.equal(defOf(host, name).weight, weight, 'the Save stands on a Re-read');
    await host.send('Later.', reply('Later.', ['+ coin 1']));
    await host.st.deleteMessage(indexOf(host, 'Rested.'));
    await same(t, host, 'an earlier reply deleted');
    assert.equal(defOf(host, name).weight, weight);
    await host.st.deleteMessage(indexOf(host, 'Loaded.'));
    await same(t, host, 'the reply that gave it deleted');
  });
}

test('a second weight outlives the deleted reply that held the first', async t => {
  const host = await story(t, LINES);
  await host.send('Rest.', reply('Rested.', ['+ coin 1']));
  await save(host, swap('Rope | 2 |', 'Rope | 2 | | weight: 6'));
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  await save(host, swap('weight: 6', 'weight: 8'));
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await host.st.deleteMessage(indexOf(host, 'Rested.'));
  await same(t, host, 'deleted');
  assert.equal(defOf(host, 'Rope').weight, 8);
});

test('taking a weight off outlives the deleted reply that held it', async t => {
  const host = await story(t, LINES);
  await host.send('Rest.', reply('Rested.', ['+ coin 1']));
  await save(host, swap('Rope | 2 |', 'Rope | 2 | | weight: 6'));
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  await save(host, swap('Rope | 2 | | weight: 6', 'Rope | 3 |'));
  await host.send('Later.', reply('Later.', ['+ coin 1']));
  await host.st.deleteMessage(indexOf(host, 'Rested.'));
  await same(t, host, 'deleted');
  assert.deepEqual([defOf(host, 'Rope').weight, stack(host, 'Rope').qty], [undefined, 3]);
});

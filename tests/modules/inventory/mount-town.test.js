// The `mountTown` rule mark in a chat (owner, 23 Dec: "now it doesn't create base and move things?"; made-up names): a line that finds nothing in reach takes the load of
// the party's own mount standing at another spot of the scene's town, known or not; a mount in another known town stays out of reach; and `on:` with `left at:`, `from:` or `in:`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, notUsed, stacksNamed } from './bag-flow.helpers.js';

const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const refused = async (host, ...lines) => { const before = notUsed(host).length; await say(host, ...lines); return notUsed(host).slice(before); };
// Where each lot is: `place`, `wagon`/`cart` (a mount), a bag's name or `loose`.
const lots = (host, name) => stacksNamed(host, name).map(stack => {
  const { stacks, defs } = host.head().domains.inventory;
  return [stack.place ?? (stack.in ? defs[stacks[stack.in].def].name : stack.on ? stack.on.split(' ').at(-1) : 'loose'), stack.qty];
}).sort((a, b) => (`${a}` < `${b}` ? -1 : 1));

async function story(t, { old = false, scene = 'Tarn / Eel Quay' } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  const { setRuleMarks } = host.store;
  if (old) host.store.setRuleMarks = (index, names) => { for (const mark of ['mountTown', 'townLoad']) if (names.includes(mark)) names.splice(names.indexOf(mark), 1); return setRuleMarks(index, names); };
  // (the map knows a place once the story has been there)
  await say(host, '~ place Farrowgate | kind: town', '+ mount Ash wagon | kind: wagon | where: with the party', '+ mount Dun cart | kind: cart | where: with the party');
  await say(host, '~ place Tarn / Kiln Row | kind: street');
  await say(host, '~ place Tarn / Eel Quay | kind: street', '+ item Rations | qty: 24 | on: Ash wagon', '+ item Oat sack | qty: 3 | on: Ash wagon', '+ item Rope | qty: 2 | on: Dun cart');
  await say(host, `~ place ${scene}`);
  assert.deepEqual(notUsed(host), []);
  return host;
}
const park = (host, where, mount = 'Ash wagon') => say(host, `~ mount ${mount} | where: ${where}`);
async function same(t, host) {
  const picture = from => JSON.stringify([from.head().domains.scene, from.head().domains.inventory]);
  const live = picture(host);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(picture(host), live, 'a Re-read equals live');
  host.store.rebuild();
  assert.equal(picture(host), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [createModule()], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, 'a reload equals live');
}

test('the wagon stands at another spot of the town, known or not: what the story unloads there, then rides on, lies where it says', async t => {
  const known = ['stabled at Tarn / Kiln Row', 'parked in the corner slot east of Kiln Row under guard'];
  const rows = [...[...known, 'halted at Tarn / Tallow Yard', 'halted behind the tannery'].map(where => ['Tarn / Eel Quay', where]), ['Tarn', known[1]], ['Tarn', 'parked in the corner slot east of Cooper Stores']];
  for (const [scene, where] of rows) {
    const host = await story(t, { scene });
    await park(host, where);
    const out = await refused(host, '- item Rations | qty: 24 | left at: Tarn / Loft', '- item Oat sack | qty: 1 | left at: Tarn', '~ place South Weir', '~ mount Ash wagon | where: halted at South Weir');
    assert.deepEqual([out, lots(host, 'Rations'), lots(host, 'Oat sack')], [[], [['Tarn / Loft', 24]], [['Tarn', 1], ['wagon', 2]]], where);
    await same(t, host);
  }
});

test('the town the reply began in counts after the story moved on', async t => {
  const host = await story(t);
  await park(host, 'stabled at Tarn / Kiln Row');
  assert.deepEqual(await refused(host, '~ place South Weir', '- item Rations | qty: 4'), []);
  assert.deepEqual(lots(host, 'Rations'), [['wagon', 20]]);
  await same(t, host);
  await say(host, 'Nothing.');
  assert.equal((await refused(host, '- item Rations | qty: 4')).length, 1, 'the next reply is not in Tarn any more');
});

test('a count, a note, a bag, a near name and a use reach it too; a raised count asks no carry limit', async t => {
  const host = await story(t);
  await say(host, '+ item Hemp pack | kind: bag');
  await park(host, 'parked behind the tannery');
  assert.deepEqual(await refused(host, '- item Ration', '~ item Oat sack | note: damp', '~ item Rope | in: Hemp pack'), []);
  assert.deepEqual([lots(host, 'Rations'), lots(host, 'Rope'), stacksNamed(host, 'Oat sack')[0].note], [[['wagon', 23]], [['Hemp pack', 2]], 'damp']);
  assert.deepEqual(await refused(host, '~ item Rations | qty: 400', '~ item Oat sack | left at: Tarn / Loft'), []);
  assert.deepEqual([lots(host, 'Rations'), lots(host, 'Oat sack'), host.sdk.query('inventory.encumbrance').encumbered], [[['wagon', 400]], [['Tarn / Loft', 3]], false]);
  await same(t, host);
});

test('a wagon in another known town stays out of reach; so does one a day off, one on the way there, a sold one and somebody else\'s', async t => {
  const host = await story(t);
  await say(host, '+ present Brock', '+ mount Brock\'s mule | kind: mule | where: with the party', '+ item Tallow | qty: 4 | on: Brock\'s mule');
  await park(host, 'tied behind the tannery', 'Brock\'s mule');
  assert.equal((await refused(host, '- item Tallow | left at: Tarn')).length, 1);
  for (const where of ['stabled at Farrowgate', 'parked behind the inn at Farrowgate', 'left a day north of Tarn', 'halted on the Farrowgate road', 'sold to a carter behind the tannery']) {
    await park(host, where);
    assert.equal((await refused(host, '- item Rations | qty: 4', '- item Rations | qty: 4 | left at: Tarn')).length, 2, where);
    assert.deepEqual(lots(host, 'Rations'), [['wagon', 24]]);
  }
  await same(t, host);
});

test('what is in reach comes first; a line that names somewhere else does not mean the wagon; told again it is not unloaded twice', async t => {
  const host = await story(t);
  await park(host, 'parked behind the tannery');
  await say(host, '+ item Rations | qty: 2', '- item Rations | qty: 1');
  assert.deepEqual(lots(host, 'Rations'), [['loose', 1], ['wagon', 24]]);
  assert.equal((await refused(host, '- item Oat sack | from: Farrowgate', '- item Oat sack | on: Dun cart')).length, 2);
  assert.deepEqual(await refused(host, '- item Oat sack | qty: 2 | from: Tarn', '- item Rope | qty: 2 | left at: Tarn / Loft', '- item Rope | qty: 2 | left at: Tarn / Loft'), []);
  assert.deepEqual([lots(host, 'Oat sack'), lots(host, 'Rope')], [[['wagon', 1]], [['Tarn / Loft', 2]]]);
});

test('two such mounts holding it: the usual order, no refusal', async t => {
  const host = await story(t);
  await say(host, '+ item Rations | qty: 5 | on: Dun cart');
  await park(host, 'parked behind the tannery');
  await park(host, 'stabled at Tarn / Kiln Row', 'Dun cart');
  assert.deepEqual(await refused(host, '- item Rations | qty: 26 | left at: Tarn / Loft'), []);
  // (which of the two is emptied first goes by the lots' ids, drawn anew in each chat)
  const [loft, ...rest] = lots(host, 'Rations');
  assert.deepEqual([loft, rest.map(([, qty]) => qty)], [['Tarn / Loft', 26], [3]]);
  await same(t, host);
});

test('on: with left at:, from: or in: takes that mount\'s load wherever it stands, before what you carry', async t => {
  const host = await story(t);
  await say(host, '+ item Hemp pack | kind: bag', '+ item Rations | qty: 2');
  await park(host, 'stabled at Farrowgate');
  assert.deepEqual(await refused(host, '- item Rations | qty: 10 | on: Ash wagon | left at: Farrowgate / Loft', '- item Rations | qty: 1 | on: Ash wagon | from: Farrowgate', '~ item Oat sack | on: Ash wagon | in: Hemp pack'), []);
  assert.deepEqual([lots(host, 'Rations'), lots(host, 'Oat sack')], [[['Farrowgate / Loft', 10], ['loose', 2], ['wagon', 13]], [['Hemp pack', 3]]]);
  assert.deepEqual(await refused(host, '~ item Rations | on: Ash wagon | left at: Farrowgate / Barn'), []);
  assert.deepEqual(lots(host, 'Rations'), [['Farrowgate / Barn', 13], ['Farrowgate / Loft', 10], ['loose', 2]]);
  await same(t, host);
  // (with the party: the same, not your loose ones)
  await park(host, 'with the party', 'Dun cart');
  await say(host, '+ item Rope | qty: 1', '- item Rope | qty: 2 | on: Dun cart | left at: Tarn');
  assert.deepEqual(lots(host, 'Rope'), [['Tarn', 2], ['loose', 1]]);
});

test('an older reply refuses such lines as it did, live and on Re-read', async t => {
  const host = await story(t, { old: true });
  await park(host, 'parked behind the tannery');
  assert.equal((await refused(host, '- item Rations | qty: 24 | left at: Tarn', '- item Rations | qty: 24 | on: Ash wagon | left at: Tarn')).length, 2);
  assert.deepEqual(lots(host, 'Rations'), [['wagon', 24]]);
  await same(t, host);
});

test('with no map only a place of the town counts: nobody can say that an unknown one is not elsewhere', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await say(host, '~ place Tarn / Eel Quay', '+ mount Ash wagon | kind: wagon | where: with the party', '+ item Rations | qty: 24 | on: Ash wagon');
  for (const [where, count] of [['stabled at Farrowgate', 1], ['parked behind the tannery', 1], ['halted at Tarn / Tallow Yard', 0]]) {
    await park(host, where);
    assert.equal((await refused(host, '- item Rations')).length, count, where);
  }
});

// What a story mount carries, in the Bag text (made-up people and animals): written under the mount's header, an unchanged Save does nothing, a line
// written under it loads on it, a line moved out comes off, the header moved to Assets takes its load there (and off the reader), and replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stacksNamed } from './bag-flow.helpers.js';
import { LINES, story, modelOf, planned, save, stack, load, same } from './cartload.helpers.js';
import { bagTree } from '../../../modules/inventory/bag-tree.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

test('the load is written under the mount\'s header, bags and what is in them too; the text as it opened does nothing', async t => {
  const host = await story(t);
  const { start, plan, model } = planned(host);
  assert.match(start.text, /\[Inventory > Marlow > Piebald ox \| \d+\]\nDried plums \| 3 \|/);
  assert.match(start.text, /\[Inventory > Marlow > Piebald ox > Sack of barley \| \d+\]\nOat flour \| 2 \|/);
  assert.ok(!/\[Inventory > Marlow \| \d+\][^[]*Dried plums/.test(start.text), "not loose with you");
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []]);
  const tree = bagTree(plan.parsed, { reader: 'Marlow', people: model.people });
  assert.ok(tree.some(top => top.subs.some(sub => sub.title === 'Piebald ox' && sub.rows.some(row => row.name === 'Dried plums'))), 'the table shows it under the mount');
});

test('a line written under the header loads on the mount; moved out it comes off; a new bag under it is on it', async t => {
  const host = await story(t);
  await save(host, text => text.replace(/(\[Inventory > Marlow > Piebald ox \| \d+\])/, '$1\nSalt | 1 |'));
  assert.equal(stack(host, 'Salt').on, 'm:piebald ox');
  await save(host, text => text.replace('Salt | 1 |\n', '').replace(/(\[Inventory > Marlow( \| \d+)?\])/, '$1\nSalt | 1 |'));
  assert.equal(stack(host, 'Salt').on, undefined);
  await save(host, text => `${text}\n\n[Inventory > Marlow > Piebald ox > Saddle pouch | 2]\nAwl | 1 |`);
  assert.equal(stack(host, 'Saddle pouch').on, 'm:piebald ox');
  assert.equal(stack(host, 'Awl').in, stack(host, 'Saddle pouch').id);
  await same(t, host, 'edited');
});

test('the header moved to Assets takes its load there and off the reader; moved back it counts again; no item moves are made', async t => {
  const host = await story(t);
  const heavy = load(host);
  const there = await save(host, text => {
    const line = text.split('\n').find(row => row.includes('> Piebald ox |') && !row.includes('Sack'));
    const number = line.slice(line.lastIndexOf('|'));
    const rest = text.replace(line, '').replace(/(\[Inventory > Marlow > Piebald ox > Sack of barley \| \d+\])/, '[Assets > Low Ford > Piebald ox > Sack of barley | 10]');
    return `${rest}\n\n[Assets > Low Ford > Piebald ox ${number}`;
  });
  assert.deepEqual(there.mounts.map(row => row.mount), ['Piebald ox']);
  assert.equal(host.sdk.query('mounts.list')[0].where, 'Low Ford');
  assert.ok(load(host) < heavy, 'what is on the stabled mount is off the reader');
  assert.equal(stack(host, 'Dried plums').on, 'm:piebald ox', 'the load points at the mount, so it went with it');
  assert.equal(stack(host, 'Rope').on, undefined);
  await same(t, host, 'stabled');
  const back = await save(host, text => text.replace(/\[Assets > Low Ford > Piebald ox( > Sack of barley)? \|/g, (_, sack) => `[Inventory > Marlow > Piebald ox${sack ?? ''} |`));
  assert.deepEqual(back.mounts.map(row => row.mount), ['Piebald ox']);
  assert.equal(load(host), heavy, 'moved back it counts again');
});

test('textLoads: a stabled mount\'s load is not the reader\'s', async t => {
  const host = await story(t, [...LINES, '~ mount Piebald ox | where: stabled at Low Ford']);
  const { plan, model } = planned(host);
  const real = host.sdk.query('inventory.loads')[0];
  assert.equal(textLoads(plan.parsed, model, 'Marlow')[0].load, real.load);
});

test('a loaded mount\'s header renamed with its lines still under it is the mount renamed, not a new carrier', async t => {
  const host = await story(t);
  const plan = await save(host, text => text.replace('> Piebald ox | ', '> Spotted ox | ').replace('> Piebald ox > Sack of barley', '> Spotted ox > Sack of barley'));
  assert.deepEqual(plan.mounts, [{ mount: 'Piebald ox', name: 'Spotted ox' }]);
  assert.equal(plan.payload, null, 'no carrier made, nothing moved');
  assert.equal(host.sdk.query('mounts.list')[0].name, 'Spotted ox');
  assert.equal(stack(host, 'Dried plums').on, 'm:piebald ox');
  assert.equal(stacksNamed(host, 'Spotted ox').length, 0, 'no carrier item');
  await same(t, host, 'renamed');
});

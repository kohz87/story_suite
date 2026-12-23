// The `mountPlace` rule mark in a chat (owner, 23 Dec; made-up names): horses left at one place stand under that one place in the Bag, with the things left there
// and a base; at the scene's place their load is at hand and counts; an older reply reads as it did; "(named Asta, …)" names the mount; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, notUsed, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const PEN = 'inside the east-wall grass-pen in Tarn';
const START = ['~ place Tarn | kind: settlement', '+ mount Bay mare | kind: horse | where: with the party', '+ mount Dun cob | kind: horse | where: with the party', '+ mount Ash wagon | kind: wagon | where: with the party',
  '+ item Saddle | on: Ash wagon', '+ item Oat sack | qty: 2 | on: Ash wagon'];
const LEFT = [`~ mount Bay mare | where: rested and strong ${PEN}`, `~ mount Dun cob | where: rested and sound ${PEN}`, '~ mount Ash wagon | where: greased and loaded with four grain-sacks and twenty-four rations in Tarn\'s east-wall grass-pen'];
const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const go = (host, place) => say(host, `~ place ${place} | kind: yard`);
const modelOf = host => host.sdk.query('inventory.bagEdit', { people: [] });
const headers = host => bagText(modelOf(host), { reader: 'Marlow' }).text.split('\n').filter(line => line.startsWith('[Place'));
const mounts = host => host.head().domains.scene.mounts;
const row = (host, name) => Object.values(mounts(host)).find(each => each.name === name);

async function story(t, { old = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  if (old) {
    const { setRuleMarks } = host.store;
    host.store.setRuleMarks = (index, names) => { if (names.includes('mountPlace')) names.splice(names.indexOf('mountPlace'), 1); return setRuleMarks(index, names); };
  }
  await say(host, ...START);
  await go(host, 'Tarn / East-Wall Meadows');
  await say(host, ...LEFT);
  return host;
}
async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.scene, from.head().domains.inventory, from.sdk.query('inventory.loads'), modelOf(from)]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [createModule()], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

test('the mounts of one place are one group, with the things left there and a base; the stored words stay; an unchanged Save sends nothing', async t => {
  const host = await story(t);
  await say(host, '+ item Tent', '- item Tent | left at: Tarn / East-Wall Meadows');
  await go(host, 'Low Barley Croft');
  assert.deepEqual(headers(host), ['[Place > Tarn / East-Wall Meadows]', '[Place > Tarn / East-Wall Meadows > Bay mare | 40]', '[Place > Tarn / East-Wall Meadows > Dun cob | 40]', '[Place > Tarn / East-Wall Meadows > Ash wagon | 150]']);
  assert.equal(row(host, 'Bay mare').where, `rested and strong ${PEN}`);
  const model = modelOf(host);
  const start = bagText(model, { reader: 'Marlow' });
  const same2 = planBagText(model, start, start.text, { reader: 'Marlow', people: [] });
  assert.deepEqual([same2.errors, same2.mounts], [[], []]);
  const moved = planBagText(model, start, start.text.replace('[Place > Tarn / East-Wall Meadows > Bay mare', '[Place > Quill Court > Bay mare'), { reader: 'Marlow', people: [] });
  assert.deepEqual([moved.errors, moved.mounts], [[], [{ mount: 'Bay mare', where: 'Quill Court', placed: true }]]);
  await same(t, host, 'one place');
});

test('where the scene is, a mount is with the party: its load is taken and counts, as one stabled at the scene\'s place; away, it is out of reach', async t => {
  const host = await story(t);
  const [you] = host.sdk.query('inventory.loads');
  assert.equal(you.limit, 30 + 40 + 40 + 150);
  assert.ok(you.load > 0);
  await say(host, '- item Oat sack | qty: 1', '+ item Lantern | on: Ash wagon');
  assert.deepEqual([notUsed(host), stacksNamed(host, 'Oat sack')[0].qty, typeof stacksNamed(host, 'Lantern')[0].on], [[], 1, 'string']);
  assert.match(host.st.requests.at(-1).chat.map(message => message.content).join('\n'), /with the party: Bay mare/);
  await go(host, 'Low Barley Croft');
  assert.equal(host.sdk.query('inventory.loads')[0].limit, 30);
  await say(host, '+ item Rope | on: Ash wagon');
  assert.equal(stacksNamed(host, 'Rope')[0].on, undefined);
  const kept = JSON.stringify([mounts(host), host.head().domains.inventory]);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(JSON.stringify([mounts(host), host.head().domains.inventory]), kept, 'a Re-read equals live');
  await same(t, host, 'reach');
});

test('an older reply reads its lines as it did, live and on Re-read', async t => {
  const host = await story(t, { old: true });
  await say(host, '+ item Lantern | on: Ash wagon');
  assert.equal(stacksNamed(host, 'Lantern')[0].on, undefined, 'the wagon was away for it');
  const live = JSON.stringify(host.head().domains.inventory);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(JSON.stringify(host.head().domains.inventory), live);
  await same(t, host, 'older');
});

test('a swipe and a deleted reply give the state before it', async t => {
  const host = await story(t);
  const before = JSON.stringify([mounts(host), host.head().domains.inventory]);
  await say(host, '- item Saddle', '~ mount Bay mare | where: stabled at The Tin Sledge in Tarn (named Asta)');
  await host.swipe(reply('Else.', ['+ item Lantern | on: Ash wagon']));
  assert.equal(typeof stacksNamed(host, 'Lantern')[0].on, 'string');
  await same(t, host, 'swiped');
  await host.st.deleteMessage(host.ctx.chat.length - 1);
  assert.equal(JSON.stringify([mounts(host), host.head().domains.inventory]), before);
});

test('"(named Asta, …)" and "(now called Asta)" rename the mount; no one\'s, no other mount\'s, no old name and no plain word; an older reply does not', async t => {
  const host = await story(t);
  await say(host, '~ mount Bay mare | where: penned at Low Barley Croft (named Asta, bonded to Marlow)', '~ mount Dun cob | where: penned at Low Barley Croft (now called Brim)');
  assert.deepEqual([row(host, 'Asta')?.was, row(host, 'Brim')?.was], [['Bay mare'], ['Dun cob']]);
  assert.equal(row(host, 'Asta').where, 'penned at Low Barley Croft (named Asta, bonded to Marlow)');
  await host.sdk.command('mounts.edit', { mount: 'Asta', name: 'Star' });
  await say(host, '~ mount Star | where: penned at Low Barley Croft (named Asta)', '~ mount Brim | where: at Low Barley Croft (named Star)', '~ mount Ash wagon | where: at Low Barley Croft (called old, Az\'s cart)');
  assert.deepEqual(Object.values(mounts(host)).map(each => each.name), ['Star', 'Brim', 'Ash wagon'], 'the reader\'s own name stays');
  assert.equal(row(host, 'Brim').where, 'at Low Barley Croft (named Star)', 'the rest of the line counts');
  await say(host, '~ mount Ash wagon | where: at Tarn (the reeve\'s wagon, Clover)');
  assert.ok(row(host, 'Ash wagon'));
  await same(t, host, 'named');
  const old = await story(t, { old: true });
  await say(old, '~ mount Bay mare | where: penned at Low Barley Croft (named Asta)');
  assert.ok(row(old, 'Bay mare'));
});

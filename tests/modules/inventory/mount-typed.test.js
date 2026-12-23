// A mount in a chat (rule mark `mountWhole`; made-up names): a place typed in the Bag's Edit header keeps its own words until the story moves the mount, a bracket after an
// inn names the inn and not the horse, and the load of a wagon at another spot of the town is not at hand; an older reply reads as it did; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

const START = ['~ place Tarn / Red Mill | kind: building', '+ mount Bay mare | kind: horse | where: with the party', '+ mount Ash wagon | kind: wagon | where: with the party', '+ item Oat sack | qty: 2 | on: Ash wagon'];
const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const mounts = host => Object.values(host.head().domains.scene.mounts);
const modelOf = host => host.sdk.query('inventory.bagEdit', { people: [] });
const textOf = host => bagText(modelOf(host), { reader: 'Marlow' });
const headers = host => textOf(host).text.split('\n').filter(line => line.startsWith('[Place'));

async function story(t, { old = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  const { setRuleMarks } = host.store;
  if (old) host.store.setRuleMarks = (index, names) => { if (names.includes('mountWhole')) names.splice(names.indexOf('mountWhole'), 1); return setRuleMarks(index, names); };
  await say(host, ...START);
  return host;
}
async function same(t, host) {
  const picture = from => JSON.stringify([from.head().domains.scene, from.head().domains.inventory, from.sdk.query('inventory.loads'), modelOf(from)]);
  const live = picture(host);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(picture(host), live, 'a Re-read equals live');
  host.store.rebuild();
  assert.equal(picture(host), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [createModule()], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, 'a reload equals live');
}
async function retype(host, from, to) {
  const start = textOf(host);
  const plan = planBagText(modelOf(host), start, start.text.replace(from, to), { reader: 'Marlow', people: [] });
  assert.deepEqual(plan.errors, []);
  const answer = await saveBagText({ command: (type, args) => host.sdk.command(type, args) }, plan.payload, plan.mounts);
  assert.notEqual(answer?.ok, false, answer?.message);
}

test('a header typed in the Bag keeps its own words, also after a pencil edit; an unchanged Save sends nothing; the story\'s next where is read as ever', async t => {
  const host = await story(t);
  await say(host, '~ mount Bay mare | where: stabled at Low Barley Croft', '~ place Hallow');
  let now = 'Low Barley Croft';
  for (const typed of ['Shed in Tarn', 'Red barn at Tarn', 'The Rusty Pike, upper yard']) {
    await retype(host, `[Place > ${now} > Bay mare`, `[Place > ${typed} > Bay mare`);
    now = typed;
    assert.ok(headers(host).some(line => line.startsWith(`[Place > ${typed} > Bay mare`)), headers(host).join());
  }
  await host.sdk.command('mounts.edit', { mount: 'Bay mare', where: now, condition: 'muddy' });
  assert.ok(headers(host).some(line => line.startsWith(`[Place > ${now} > Bay mare`)));
  const start = textOf(host);
  const plan = planBagText(modelOf(host), start, start.text, { reader: 'Marlow', people: [] });
  assert.deepEqual([plan.payload, plan.errors, plan.mounts], [null, [], []]);
  await say(host, 'Nothing.');
  await same(t, host);
  await say(host, '~ mount Bay mare | where: rested in the yard at Low Barley Croft');
  assert.equal(mounts(host)[0].placed, undefined);
  assert.ok(headers(host).some(line => line.startsWith('[Place > Low Barley Croft > Bay mare')));
  await same(t, host);
});

test('"at the inn (named The Brass Eel)" is the inn\'s name; "(named Asta)" after the animal\'s own words or a named place is the animal\'s', async t => {
  const host = await story(t);
  for (const where of ['at the inn (named The Brass Eel)', 'at the inn (named Harbour House)', 'at Low Barley (called Harbour House)', 'resting (now called The Brass Eel)']) {
    await say(host, `~ mount Bay mare | where: ${where}`);
    assert.equal(mounts(host)[0].name, 'Bay mare', where);
  }
  await say(host, '~ mount Bay mare | where: rested and sound (named Asta)');
  assert.equal(mounts(host)[0].name, 'Asta');
  await say(host, '~ mount Asta | where: penned at Low Barley Croft (now called Brim)');
  assert.equal(mounts(host)[0].name, 'Brim');
  await same(t, host);
  const old = await story(t, { old: true });
  await say(old, '~ mount Bay mare | where: at the inn (named Harbour House)');
  assert.equal(mounts(old)[0].name, 'Harbour House', 'an older reply reads it as it did');
  await same(t, old);
});

test('a wagon at the Red Lion is not at the Red Mill: no more is loaded on it; an older reply loads it as it did', async t => {
  for (const old of [false, true]) {
    const host = await story(t, { old });
    await say(host, '~ mount Ash wagon | where: parked in the Red Lion yard in Tarn');
    await say(host, '+ item Lantern | on: Ash wagon');
    assert.equal(typeof stacksNamed(host, 'Lantern')[0].on, old ? 'string' : 'undefined');
    if (!old) assert.equal(host.sdk.query('inventory.loads')[0].limit, 30 + 40);
    await same(t, host);
  }
});

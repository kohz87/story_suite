// What the Bag and the newest card show before the first reply is what that reply then sets, in the chats where the start is read another way: no Story Director,
// no world, no packs, two greetings, a purchase made first, clothes set and cleared (ui/select/start-own.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { aiMessage, createHost } from '../../testkit/index.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { createModule } from '../../modules/director/module.js';
import { makeReader } from '../../ui/port/sb-port.js';
import { buildSelectors } from '../../ui/select/build.js';
import { checksModule } from '../../modules/checks/module.js';
import { skillsModule } from '../../modules/skills/module.js';
import { pack, reply } from '../modules/time/start-line/start.helpers.js';

const GREETING = '<!-- ~ start 599-10-01 07:00 | outfit: filthy rags | money: 7 -->\nMorning comes with tar on the air.';
const GAME = JSON.stringify({ id: 'purse', version: '1.0.0', name: 'Purse', format: 4, kind: 'game', requires: { suite: '^0.1' }, content: { start: { money: 40 } } });
const SHOP = { id: 'shop', version: '1.0.0', commands: { 'shop.buy': ctx => { ctx.call('wallet.pay', { amount: 5 }); return { summary: 'Bought.' }; } } };

async function open(t, { modules = [createModule()], packs = [pack(), GAME], greetings = [GREETING] } = {}) {
  const host = await createHost({ modules });
  t.after(() => host.close());
  for (const text of packs) assert.equal((await host.packs.packs.install(text, { origin: 'pack.json' })).ok, true);
  await host.st.loadChat(greetings.map(text => aiMessage(text)));
  const pick = buildSelectors(() => host.ctx, host.sdk);
  const ask = makeReader(host.sdk);
  const seen = () => {
    const bag = pick.bag(ask);
    return { purse: bag.edit.purse, worn: bag.tree[0]?.subs.find(sub => sub.title === 'Equipment')?.rows.find(row => row.desc === 'worn')?.name ?? null, card: pick.chat(ask).replies.at(-1)?.closed?.purse ?? null };
  };
  const stored = () => ({ purse: host.sdk.query('inventory.wallet').coin, worn: host.head().domains.scene.you?.outfit || null });
  const given = () => ({ you: pick.you(ask), bag: pick.bag(ask) });
  return { host, given, seen, stored, say: async () => { castPlans.clear(); await host.send('Go on.', reply('Time passes.')); } };
}

// Before the reply: the given purse and clothes; after it the story holds the same, and the Bag and card still say so.
async function same(chat, purse, worn) {
  const before = chat.seen();
  assert.deepEqual([before.purse, before.worn], [purse, worn]);
  assert.match(before.card ?? '', new RegExp(`^${purse}\\b`));
  await chat.say();
  assert.deepEqual([chat.stored().purse, chat.stored().worn?.toLowerCase() ?? null], [purse, worn?.toLowerCase() ?? null]);
  assert.deepEqual(chat.seen(), before);
}

test('with Story Director, a world and a game', async t => same(await open(t), 7, 'Filthy rags'));
test('without Story Director', async t => same(await open(t, { modules: [] }), 7, 'Filthy rags'));
test('without a world', async t => same(await open(t, { packs: [GAME] }), 7, 'Filthy rags'));
test('without any pack', async t => same(await open(t, { packs: [] }), 7, 'Filthy rags'));
test('with two greetings before the first message, as in a group: the first one\'s line', async t => same(await open(t, { greetings: [GREETING, 'Another speaks.'] }), 7, 'Filthy rags'));

test('money the reader spent first: the purse is theirs', async t => {
  const chat = await open(t, { modules: [createModule(), SHOP] });
  assert.equal((await chat.host.sdk.command('shop.buy', {})).ok, true);
  await same(chat, 35, 'Filthy rags');
});

test('clothes set and cleared before the first message stay cleared', async t => {
  const chat = await open(t);
  for (const outfit of ['a red coat', '']) assert.equal((await chat.host.sdk.command('scene.you', { outfit })).ok, true);
  await same(chat, 7, null);
});

test('an outfit and an older wearing are both shown, as the narrator is told both', async t => {
  const chat = await open(t);
  assert.equal((await chat.host.sdk.command('scene.you', { outfit: 'a red coat', wearing: 'old boots' })).ok, true);
  assert.equal(chat.seen().worn, 'A red coat, old boots');
});

test('a message sent and not answered yet shows the same; a chat that went on shows its own', async t => {
  const chat = await open(t, { modules: [] });
  chat.host.ctx.chat.push({ is_user: true, mes: 'Go on.', extra: {} });
  assert.deepEqual([chat.seen().purse, chat.seen().worn], [7, 'Filthy rags']);
  chat.host.ctx.chat.push(aiMessage('Time passes.'));
  assert.deepEqual([chat.seen().purse, chat.seen().worn], [40, null], 'passed by: the line is not read any more');
});

const GIVEN = '<!-- ~ start 599-10-01 07:00 | always: does not age | skill: Stillcut (Adept): one cut | skill: Swimming | item: Fang knife (equipped): a tooth | item: Nails x3 -->\nMorning.';
test('the opening\'s note, skills and things show before the first message, and are the reader\'s own after it', async t => {
  const chat = await open(t, { modules: [createModule(), checksModule, skillsModule], greetings: [GIVEN] });
  const { you, bag } = chat.given();
  assert.deepEqual([you.always, you.skills], ['does not age', []]);
  assert.deepEqual(you.start, [{ name: 'Stillcut', note: 'Adept', desc: 'one cut' }, { name: 'Swimming', note: 'Novice', desc: '' }]);
  assert.deepEqual(bag.start, [{ name: 'Fang knife', note: 'equipped', desc: 'a tooth' }, { name: 'Nails', note: '×3', desc: '' }]);
  assert.equal((await chat.host.sdk.command('inventory.add', { name: 'nails', qty: 1 })).ok, true);
  assert.deepEqual(chat.given().bag.start.map(row => row.name), ['Fang knife'], 'one they have already is not to come');
  await chat.say();
  const after = chat.given();
  assert.deepEqual([after.you.start, after.bag.start, after.you.always], [undefined, undefined, 'does not age']);
  assert.deepEqual(after.you.skills.map(row => row.name).sort(), ['Stillcut', 'Swimming']);
});

test('with no Skills the opening\'s skills are not shown', async t => {
  const chat = await open(t, { greetings: [GIVEN] });
  assert.equal(chat.given().you.start, undefined);
  assert.equal(chat.given().bag.start.length, 2);
});

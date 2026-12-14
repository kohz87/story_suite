// Before the first reply the greeting's card, the Bag and its Edit show the purse and clothes the greeting's start line gives (the shipped Arsveil-Type0's
// 596 opening), each greeting its own, and the same after the first reply; a purse the reader set stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCard } from '../../packs/card-build.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { makeReader } from '../../ui/port/sb-port.js';
import { buildSelectors } from '../../ui/select/build.js';
import { bagTable } from '../../ui/tabs/bag/bag-table.js';
import { bagText } from '../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../modules/inventory/bag-text-plan.js';
import { installFakeDom } from '../helpers/ui-fake-dom.js';
import { greetingOf, reply } from '../modules/time/start-line/start.helpers.js';
import { newHost } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const CARD = JSON.parse(buildCard(JSON.parse(WORLD)).json).data;

async function open(t, { game = true } = {}) {
  const host = await newHost(true, {}, {}, WORLD);
  t.after(() => host.done());
  if (game) assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
  await host.st.loadChat([greetingOf(CARD.first_mes, ...CARD.alternate_greetings)]);
  const pick = buildSelectors(() => host.ctx, host.sdk);
  const ask = makeReader(host.sdk);
  // (the card's purse, the Edit's, the Bag's Wearing line)
  const seen = () => {
    const bag = pick.bag(ask);
    return [pick.chat(ask).replies.at(-1)?.closed?.purse, bag.edit.purse, bag.wearing ?? null];
  };
  return { host, seen, bag: () => pick.bag(ask), say: async () => { castPlans.clear(); await host.send('Go on.', reply('Time passes.')); } };
}

test('each opening shows its own purse and clothes at once, and the first reply changes neither', async t => {
  const { host, seen, bag, say } = await open(t);
  const first = seen();
  assert.deepEqual(first.slice(1), [40, null], 'Bluewatch: the game\'s money');
  await host.st.swipeTo(0, 1);
  const prologue = seen();
  assert.deepEqual(prologue.slice(1), [0, 'filthy rags']);
  assert.match(prologue[0], /^0\b/);
  assert.equal(host.sdk.query('inventory.wallet').coin, 40, 'shown only: nothing is stored before the first reply');
  installFakeDom();
  assert.equal(bagTable(bag(), {}).querySelector('.bag-wearing').textContent, 'Wearing filthy rags');
  await host.st.swipeTo(0, 0);
  assert.deepEqual(seen(), first, 'swiped back');
  await host.st.swipeTo(0, 1);
  await say();
  assert.deepEqual(seen(), prologue, 'the same after the first reply');
  assert.equal(host.sdk.query('inventory.wallet').coin, 0);
  castPlans.clear();
  await host.send('Dress.', reply('You find a coat.', ['~ you outfit: a patched wool coat']));
  assert.equal(seen()[2], 'a patched wool coat', 'it follows the story');
});

test('a purse the reader set before the first message is the one shown, and it stays', async t => {
  const { host, seen, say } = await open(t);
  await host.st.swipeTo(0, 1);
  assert.equal((await host.sdk.command('wallet.set', { amount: 25 })).ok, true);
  assert.equal(seen()[1], 25);
  await say();
  assert.deepEqual(seen().slice(1), [25, 'filthy rags']);
});

test('a Bag Edit with the shown purse left alone sets none; one set there is kept, also at the game\'s own amount', async t => {
  const { host, seen, bag, say } = await open(t);
  await host.st.swipeTo(0, 1);
  const { edit } = bag();
  const start = bagText(edit, { reader: 'Rav' });
  const plan = text => planBagText(edit, start, text, { reader: 'Rav', people: [] });
  assert.match(start.text, /^Purse: 0\b/);
  assert.equal(plan(start.text).payload, null);
  assert.deepEqual(plan(start.text.replace(/^Purse: .*/, 'Purse: 40')).payload.purse.amount, 40);
  assert.equal((await host.sdk.command('inventory.bagEdit', { purse: { amount: 40, starting: true } })).ok, true);
  assert.equal(seen()[1], 40);
  await say();
  assert.equal(seen()[1], 40);
});

test('with the look switched off there is no Wearing line', async t => {
  const { host, bag } = await open(t);
  await host.st.swipeTo(0, 1);
  host.features.set('story-block.you', false);
  assert.equal(bag().wearing, undefined);
});

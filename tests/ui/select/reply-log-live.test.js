// Each reply's view reads that reply's own state (ui/select/reply-log.js over sdk `{ asOf }`) on a live host: its own changes, rolls and choices, the
// newest reply's closed card; a swipe changes only the swiped reply's; a middle delete leaves the others with their own; a rebuild and a reload agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { COMBAT_V1_TEMPLATES } from '../../../modules/rpg/templates-combat.js';
import { CORE_FEATURE } from '../../../core/features.js';
import { makeReader } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { selectReplyLog, replyIndexes } from '../../../ui/select/reply-log.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { CHAT_SHAPE } from '../../../ui/contract/chat.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const HIT = '~ dm character — a rat bite | kind: set-health | to: 1';

async function story(t, { gear = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [checksModule, createModule()] });
  t.after(() => host.close());
  host.features.set(CORE_FEATURE.leanRpg, true);
  host.features.set(CORE_FEATURE.choices, true);
  await host.send('Begin.', reply('The road.', ['~ time June 3, 1200, 08:00 am', '~ place Highmark', '~ you condition: rested']));
  for (const { definition } of COMBAT_V1_TEMPLATES) assert.equal((await host.sdk.command('dm.define', { definition: structuredClone(definition) })).ok, true);
  // (a real roster: the reader's character, as tests/ui/helpers/live-page.js makes it, so the pools come from party.pc)
  assert.equal((await host.sdk.command('dm.set', { module: 'pack.chat/character', fields: { who: 'Astra' } })).ok, true);
  host.ctx.name1 = 'Astra';
  // (Gear in fights on: the roster answers party.pc; off, the sheet row named as the reader)
  if (gear) host.features.set('story-block.gear', true);
  await host.send('Into the store.', reply('The rats come.', ['~ time June 3, 1200, 10:40 am', '~ place Grain Storehouse', HIT, '~ you condition: rat bites on both shins', '? check STR — shove the door | dc: normal', '? choice Run', '? choice Fight on']));
  await host.send('Out.', reply('The gate.', ['~ place Old Gate']));
  return host;
}
const cards = host => selectReplyLog(makeReader(host.sdk), { chat: host.ctx.chat, persona: host.ctx.name1 });
// The same cards read through one cache (as the port keeps it) must equal a fresh read after every step.
const cachedOf = host => { const cache = new Map(); return () => selectReplyLog(makeReader(host.sdk), { chat: host.ctx.chat, persona: host.ctx.name1, cache, env: 'test' }); };
const brief = list => list.map(card => ({ index: card.index, rolls: card.rolls.map(roll => roll.line), changes: card.changes.map(line => line.line), choices: card.choices, closed: card.closed ? [card.closed.place, card.closed.time] : null }));
const places = card => card.changes.filter(line => line.startsWith('To '));

for (const gear of [false, true]) test(`each reply keeps its own changes, rolls and choices, and only the newest has the closed card (${gear ? 'party.pc' : 'the reader\'s sheet row'})`, async t => {
  const host = await story(t, { gear });
  const list = cards(host);
  assert.deepEqual(checkShape(list, CHAT_SHAPE.replies), []);
  const [road, store, gate] = brief(list);
  assert.deepEqual([places(road), places(store), places(gate)], [['To Highmark'], ['To Grain Storehouse'], ['To Old Gate']]);
  assert.deepEqual([road.closed, store.closed, gate.closed], [null, null, ['Old Gate', '10:40 am']]);
  assert.deepEqual(store.choices, ['Run', 'Fight on']);
  assert.deepEqual([road.rolls, gate.rolls], [[], []], 'only the reply that rolled has a roll');
  assert.equal(store.rolls.length, 1);
  assert.match(store.rolls[0], /^STR \d+ · (great|success|at a cost|failure)$/u);
  const rolled = list[1].rolls[0];
  assert.deepEqual([rolled.who, rolled.what, rolled.total], ['You', 'STR', rolled.die + rolled.parts.reduce((sum, part) => sum + part.amount, 0)]);
  const recorded = host.ctx.chat.find(message => !message.is_user);
  assert.deepEqual(replyIndexes([recorded]), [0], 'a greeting with a record gets a view');
  assert.deepEqual(replyIndexes([{ ...recorded, extra: {} }, { is_user: true, mes: 'Hi.' }, { mes: 'The road.' }]), [2], 'one without, none');
  assert.deepEqual(replyIndexes([{ ...recorded, extra: {} }]), [0], 'the newest story message always has one (its card and action line)');
  host.store.rebuild();
  assert.deepEqual(brief(cards(host)), [road, store, gate], 'a rebuild gives the same views');
  const loaded = await createHost({ modules: [checksModule, createModule()], st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
  t.after(() => loaded.close());
  assert.deepEqual(brief(cards(loaded)), [road, store, gate], 'a reload gives the same views');
});

test('a swipe changes only the swiped reply\'s view; a middle delete leaves the others with their own', async t => {
  const host = await story(t);
  const cached = cachedOf(host);
  const [road, store] = brief(cards(host));
  assert.deepEqual(cached(), cards(host), 'cached == fresh');
  await host.swipe(reply('The gate is shut.', ['~ place Shut Gate', '? choice Knock']));
  const swiped = brief(cards(host));
  assert.deepEqual(swiped.slice(0, 2), [road, store], 'the older replies keep theirs');
  assert.deepEqual([swiped[2].closed[0], swiped[2].choices], ['Shut Gate', ['Knock']]);
  assert.deepEqual(cached(), cards(host), 'cached == fresh after a swipe');
  await host.st.swipeTo(host.ctx.chat.length - 1, 0);
  assert.equal(brief(cards(host))[2].closed[0], 'Old Gate', 'swipe back: its own again');
  assert.deepEqual(cached(), cards(host), 'cached == fresh after the swipe back');
  // an edited Re-read of the first reply: its view and every later one read again
  const first = cards(host)[0].index;
  await host.st.editMessage(first, reply('The road.', ['~ time June 3, 1200, 08:00 am', '~ place Lowmark', '~ you condition: rested']));
  assert.equal((await host.turn.reread(first)).ok, true);
  assert.deepEqual(places(brief(cards(host))[0]), ['To Lowmark']);
  assert.deepEqual(cached(), cards(host), 'cached == fresh after a Re-read');
  // delete the store reply (and the reader's message before it): its roll goes with it
  const at = host.ctx.chat.findIndex(message => !message.is_user && String(message.mes).startsWith('The rats come.'));
  await host.st.deleteMessage(at);
  await host.st.deleteMessage(at - 1);
  const after = brief(cards(host));
  assert.deepEqual(after.map(places), [['To Lowmark'], ['To Old Gate']]);
  assert.deepEqual(after.flatMap(card => card.rolls), []);
  assert.equal(after[1].closed[0], 'Old Gate');
  assert.deepEqual(cached(), cards(host), 'cached == fresh after a middle delete');
  host.store.rebuild();
  assert.deepEqual(brief(cards(host)), after, 'a rebuild agrees after the delete');
});

test('the chat view: one view per drawn reply, the newest\'s action line and closed card', async t => {
  const host = await story(t);
  const selectors = buildSelectors(() => host.ctx, host.sdk);
  const read = makeReader(host.sdk);
  const all = selectors.chat(read);
  assert.deepEqual(checkShape(all, CHAT_SHAPE), []);
  assert.deepEqual(all.replies.map(card => card.index), replyIndexes(host.ctx.chat).filter(index => all.replies.some(card => card.index === index)));
  assert.equal(all.head.index, host.ctx.chat.length - 1);
  assert.deepEqual(all.replies.filter(card => card.closed).map(card => card.index), [all.head.index]);
  const drawn = selectors.chat(read, { replies: [all.head.index] });
  assert.deepEqual(drawn.replies.map(card => card.index), [all.head.index], 'only the replies on screen');
});

test('replyIndexes: story replies only; the greeting only with a record; system messages never', () => {
  const chat = [{ mes: 'greeting' }, { is_user: true, mes: 'hi' }, { mes: 'a' }, { mes: 'sys', is_system: true }, { mes: 'b' }];
  assert.deepEqual(replyIndexes(chat), [2, 4]);
  assert.deepEqual(replyIndexes(null), []);
});

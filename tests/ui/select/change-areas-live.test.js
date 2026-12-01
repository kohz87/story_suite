// The Changes section fed by a real host's `reply.changes` (with the Director's time and quest lines): the areas, the chips, the lines not used,
// and the same lines after a reload and a middle delete as live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { replyLines } from '../../../ui/select/chat.js';
import { sinceArgs } from '../../../ui/select/reply-log.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { changeAreasOf, changeChipsOf, notUsedOf } from '../../../ui/select/change-areas.js';

const said = lines => `On.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const answer = (host, index) => host.sdk.query('reply.changes', { index, asOf: index });
const rowsOf = (host, index) => replyLines({ 'reply.changes': answer(host, index) });
const areas = rows => Object.fromEntries(changeAreasOf(rows).map(group => [group.area, group.lines.map(row => row.line)]));

async function story(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  await host.send('Begin.', said(['~ time June 3, 1200, 11:20 am']));
  await host.send('Go.', said(['! time +20m', '+ quest Rats in the cellar | goal: clear it | giver: Bo', '+ hook Old Debt — Mira owes the guild',
    '+ clock Raid | segments: 4', '+ secret Bell Curse | text: ashes', '+ item Rope | qty: 3', '+ coin 5', '~ place Auvoth', '+ present Fenna']));
  return host;
}

test('a real reply files its lines by area: the time it passed, the place, money, bag, people and the quests; hidden threads are never named', async t => {
  const host = await story(t);
  const found = areas(rowsOf(host, 4));
  assert.deepEqual(Object.keys(found), ['Time', 'Place', 'Money', 'Bag', 'People', 'Journal']);
  assert.deepEqual(found.Time, ['11:20 → 11:40 (+20 min)']);
  assert.deepEqual(found.Place, ['To Auvoth']);
  assert.deepEqual(found.Journal, ['New quest: Rats in the cellar', 'New lead: Old Debt']);
  assert.doesNotMatch(JSON.stringify(answer(host, 4)), /Raid|Bell Curse/u);
});

test('the folded chips take one line from each area before a second from any, and leave the time to the card', async t => {
  const host = await story(t);
  const chips = changeChipsOf(rowsOf(host, 4)).map(chip => chip.text);
  assert.equal(chips.length, 4);
  assert.equal(chips[0], 'To Auvoth');
  assert.match(chips[1], /^\+5/u);
  assert.deepEqual(chips.slice(2), ['+3 Rope', 'Fenna arrived']);
});

test('a quest moved and finished, and a time line the story could not use, read as such', async t => {
  const host = await story(t);
  await host.send('Search.', said(['~ quest Rats in the cellar | step: find the nest', '~ time June 2, 1200, 09:00 am']));
  const moved = rowsOf(host, 6);
  assert.deepEqual(areas(moved), { Journal: ['Quest updated: Rats in the cellar'] });
  assert.equal(changeAreasOf(moved)[0].lines[0].detail, 'find the nest');
  assert.deepEqual(changeChipsOf(moved), [{ tone: 'warn', text: 'Quest updated: Rats in the cellar ›' }]);
  assert.equal(notUsedOf(moved).length, 1, 'the time line and its card do not both list it');
  const [unused] = notUsedOf(moved);
  assert.equal(unused.line, '~ time June 2, 1200, 09:00 am');
  assert.match(unused.reason, /earlier than|before the story time/u);
  await host.send('Finish.', said(['! quest Rats in the cellar | reason: done']));
  assert.deepEqual(changeChipsOf(rowsOf(host, 8)), [{ tone: 'good', text: 'Quest done: Rats in the cellar' }]);
});

test('a reload gives the live lines, and after a middle delete the time follows the replayed clock', async t => {
  const host = await story(t);
  await host.send('Wait.', said(['! time +1h']));
  const live = [2, 4, 6].map(index => answer(host, index));
  assert.equal(live[2].lines[0].line, '11:40 → 12:40 (+1 h)');
  await host.store.flush();
  await host.st.loadChat(structuredClone(host.ctx.chat));
  assert.deepEqual([2, 4, 6].map(index => answer(host, index)), live);
  await host.st.deleteMessage(4);
  await host.st.deleteMessage(3);
  assert.equal(answer(host, 4).lines[0].line, '11:20 → 12:20 (+1 h)', 'the 20 minutes went with their reply');
});

const timeOf = (host, index) => host.sdk.query('reply.changes', { index, asOf: index, ...sinceArgs((name, args) => host.sdk.query(name, args), index) }).lines.find(line => line.glyph === 'clock')?.line;

test('a set clock time starts from the replayed clock: after a middle delete it reads as a chat never told that reply', async t => {
  t.mock.method(console, 'warn', () => {});
  const told = async replies => {
    const host = await createHost({ modules: [createModule()] });
    t.after(() => host.close());
    for (const line of replies) await host.send('Go.', said([line]));
    return host;
  };
  const [first, jump, set] = ['~ time June 3, 1200, 08:00 am', '! time +2h', '~ time 12:00 pm'];
  const host = await told([first, jump, set]);
  assert.equal(timeOf(host, 6), '10:00 → 12:00 (+2 h)');
  await host.st.deleteMessage(4);
  await host.st.deleteMessage(3);
  const never = await told([first, set]);
  assert.equal(timeOf(host, 4), timeOf(never, 4));
  assert.equal(timeOf(host, 4), '08:00 → 12:00 (+4 h)');
  assert.equal(answer(host, 4).lines[0].line, '12:00', 'asked without the clock before, no start a delete could have made stale');
  // The newest reply's ✦ sheet says the same as its card.
  const view = createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) }).view('chat');
  assert.equal(view.replyMenu.lines[0].line, '08:00 → 12:00 (+4 h)');
  assert.equal(view.replies.at(-1).changes[0].line, '08:00 → 12:00 (+4 h)');
});

test('a skip over days is filed with the time; a clock face that replay now uses is not listed as unused', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  for (const line of ['~ time June 30, 1200, 01:30 pm', '~ time 3:00 pm', '~ time 2:00 pm']) await host.send('Go.', said([line]));
  assert.equal(notUsedOf(rowsOf(host, 6)).length, 1);
  await host.st.deleteMessage(4);
  await host.st.deleteMessage(3);
  assert.deepEqual(notUsedOf(rowsOf(host, 4)), []);
  assert.equal(timeOf(host, 4), '13:30 → 14:00 (+30 min)');
  await host.send('Go.', said(['! time +2d']));
  assert.deepEqual(areas(rowsOf(host, 6)), { Time: ['14:00 → 14:00 (+2 d)', 'moved 2 days: June 30, 1200, 2:00 pm → July 2, 1200, 2:00 pm'] });
});

test('the world\'s own hour for a reply that told no time says why', async t => {
  const host = await story(t);
  host.features.set('story-director.world-events', true);
  await host.send('Wait.', said(['+ coin 1']));
  const [time] = answer(host, 6).lines;
  assert.deepEqual([time.glyph, time.detail], ['clock', 'no time line in the reply']);
});

// The Changes section fed by a real host's `reply.changes` (with the Director's time and quest lines): the areas, the chips, the lines not used,
// and the same lines after a reload and a middle delete as live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { replyLines } from '../../../ui/select/chat.js';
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

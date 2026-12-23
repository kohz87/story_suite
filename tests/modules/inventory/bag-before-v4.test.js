// A chat recorded before Bag v4 (H22) carries over (the owner's rules for chats they keep playing): it replays, rebuilds and Re-reads to the
// state it had, its mounts and carts (`mounts.list`) still add to the reader's limit, and the new rules (reach, `| on:`, `| mount`, the
// carriers' limit) apply only to replies made after the update. The fixture (fixtures/bag-before-v4.json) is a chat written by the code just
// before H22 (`chat`) and what that code said at its end (`expect`): Grey, a horse on the scene's mount list; 30 then 40 bricks (over the 70
// the reader had); a pack with bread in it; a "Sack of flour", a "Carved wooden horse" and a "Toy boat" (things, not carriers); `~ item Rope
// | on: Grey` and `+ item Brown mare | mount` (read as before: a note); bread left at the Stray Oar and taken again from Mill Road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHost } from '../../../testkit/index.js';

const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/bag-before-v4.json', import.meta.url), 'utf8'));
const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const clone = value => JSON.parse(JSON.stringify(value));

// The stacks as the fixture's `expect` lists them: name, count, whose, where, in what, note.
function stacksOf(host) {
  const inv = host.head().domains.inventory;
  return Object.values(inv.stacks).map(s => ({ name: inv.defs[s.def].name, qty: s.qty, owner: s.owner, place: s.place ?? null, in: s.in ? inv.defs[inv.stacks[s.in]?.def]?.name ?? s.in : null, note: s.note ?? '' }))
    .sort((a, b) => (a.name + a.place).localeCompare(b.name + b.place));
}
const summaries = (host, index) => (host.ctx.chat[index]?.extra?.storySuite?.receipts ?? []).map(row => row.summary);
const picture = host => JSON.stringify(host.head().domains.inventory);

async function opened(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await host.st.loadChat(clone(FIXTURE.chat));
  return host;
}

test('an old chat loads, rebuilds and keeps its things as the code before Bag v4 left them', async t => {
  const host = await opened(t);
  assert.deepEqual(stacksOf(host), FIXTURE.expect.stacks);
  assert.deepEqual(host.store.problems().map(p => ({ index: p.index, code: p.code, message: p.message })), FIXTURE.expect.problems);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, 'a cold rebuild says the same');
  // The horse on the scene's list is the reader's now: their limit is still the setting plus it, and the pack holding the bread (a carrier now) adds its 10.
  const carry = host.sdk.query('items.carry', {});
  assert.equal(FIXTURE.expect.capacity, 70);
  assert.deepEqual([carry.load, carry.capacity, carry.carriers.map(row => [row.name, row.carry])], [FIXTURE.expect.load, 70 + 10, [['Leather pack', 10]]]);
  assert.deepEqual(carry.animals.map(row => [row.name, row.carry, row.withParty]), [['Grey', 40, true]]);
  assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).carry.capacity, 80);
  const reader = host.sdk.query('inventory.loads')[0];
  assert.deepEqual([reader.limit, reader.carriers.map(row => row.name)], [80, ['Leather pack', 'Grey']]);
});

test('a Re-read of every old reply gives the state and the receipts it had: no new refusal, mount or load', async t => {
  const host = await opened(t);
  const start = picture(host);
  const replies = host.ctx.chat.map((message, index) => (/<Changes>/.test(message.mes ?? '') ? index : -1)).filter(index => index >= 0);
  assert.equal(replies.length, 8);
  for (const index of replies) {
    const before = summaries(host, index);
    const read = await host.turn.reread(index);
    assert.equal(read.ok, true, `${index}: ${JSON.stringify(read)}`);
    assert.equal(picture(host), start, `Re-read of reply ${index} keeps the state`);
    assert.deepEqual(summaries(host, index), before, `Re-read of reply ${index} keeps what each line did`);
  }
  assert.deepEqual(stacksOf(host), FIXTURE.expect.stacks);
  const fetched = host.ctx.chat.findIndex(message => /Fetched\./.test(message.mes ?? ''));
  assert.match(summaries(host, fetched).join(' '), /picks up Bread at Stray Oar/, 'the old pick-up from afar stands');
});

test('the old chat goes on under the new rules: a new reply is held to reach, and makes mounts and loads', async t => {
  const host = await opened(t);
  await host.send('Drop.', reply('Dropped.', ['- item Bread | qty: 1 | left at: Stray Oar']));
  await host.send('Again.', reply('Not there.', ['+ item Bread | from: Stray Oar']));
  assert.match(host.turn.problems().map(p => p.message).join(' '), /Bread is at Stray Oar, out of reach/);
  await host.send('Mare.', reply('Bought.', ['+ item Dun mare | mount', '+ item Saddlebags | on: Dun mare']));
  const inv = host.head().domains.inventory;
  const mare = Object.values(inv.stacks).find(stack => inv.defs[stack.def].name === 'Dun mare');
  assert.deepEqual([mare.mount, mare.carry], [true, 40]);
  assert.ok(Object.values(inv.stacks).some(stack => inv.defs[stack.def].name === 'Saddlebags' && stack.in === mare.id));
  assert.equal(host.sdk.query('items.carry', {}).capacity, 30 + 10 + 40 + 40, 'the setting, the pack, the new mare and Grey');
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live);
});

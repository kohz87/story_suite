// A companion's own purse on the real host (static rule mark `theirPurse`; owner, 30 Dec; made-up people): coins handed over and back, their own earnings, the Bag's Edit, the Bag's row, the Changes lines, an older reply, replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, fresh, notUsed, writePeople, same as sameBag } from './bag-flow.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { bagTabTree } from '../../../ui/select/bag-tree-view.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true, keepsakes: [{ name: 'Herb satchel', description: 'their own' }] };
const OLA = { id: 'npc_ola00001', name: 'Ola' };
const PEOPLE = [{ id: SAI.id, name: 'Sai' }];
const purses = host => { const { wallets } = host.head().domains.inventory; return [wallets.party?.coin ?? 0, wallets[SAI.id]?.coin ?? 0, wallets[OLA.id]?.coin ?? 0]; };
const changes = host => host.sdk.query('reply.changes', { index: host.store.headIndex() }).lines.filter(row => row.glyph === 'coin').map(row => row.line);
async function story(t) {
  const host = await fresh(t);
  await writePeople(host, [SAI, OLA]);
  await host.send('Paid.', reply('Paid.', ['+ coin 100']));
  return host;
}
async function same(t, host, label) {
  const live = JSON.stringify(host.head().domains.inventory.wallets);
  await sameBag(t, host, label);
  assert.equal(JSON.stringify(host.head().domains.inventory.wallets), live, label);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(JSON.stringify(host.head().domains.inventory.wallets), live, `${label}: Re-read`);
}

test('coins handed to a companion are in their purse, and come out of it again; nobody else has one', async t => {
  const host = await story(t);
  await host.send('Give.', reply('You pay.', ['- coin 30 | to: Sai', '- coin 5 | to: Ola', '- coin 5 | to: baker', '- coin 5 | to: Sai (for the guild fee)']));
  assert.deepEqual(purses(host), [55, 30, 0]);
  assert.equal(changes(host)[0], '−45');
  assert.match(changes(host)[1], /^Sai's purse: \+30 .*\(now 30 /);
  await same(t, host, 'handed');
  await host.send('Back.', reply('They pay back.', ['+ coin 50 | from: Sai']));
  assert.deepEqual(purses(host), [105, 0, 0], 'you get it all, theirs stops at nothing');
  assert.deepEqual(notUsed(host), []);
  await same(t, host, 'back');
});

test('what a companion earns or spends alone leaves yours; someone not travelling with you has none; one named for you is yours', async t => {
  const host = await story(t);
  await host.send('Work.', reply('Work.', ['+ coin 20 | from: smith | purse: Sai', '- coin 8 | purse: Sai']));
  assert.deepEqual(purses(host), [100, 12, 0]);
  assert.equal(changes(host).length, 2, 'no line about your purse');
  assert.match(changes(host).join(' '), /^Sai's purse: \+20 .*Sai's purse: −8 /);
  await same(t, host, 'earned');
  await host.send('Ola.', reply('Ola.', ['+ coin 20 | purse: Ola', '+ coin 3 | purse: you']));
  assert.deepEqual(purses(host), [103, 12, 0]);
  assert.match(notUsed(host).join(' '), /Ola is not travelling with you/);
});

test('an older reply moves only your purse', async t => {
  const host = await story(t);
  unmarked(host, 'theirPurse');
  await host.send('Give.', reply('You pay.', ['- coin 30 | to: Sai']));
  assert.deepEqual(purses(host), [70, 0, 0]);
});

test('the Edit has a purse line for each companion, which sets it; the Bag shows it first in their Equipment, not while it is empty', async t => {
  const host = await story(t);
  const model = () => host.sdk.query('inventory.bagEdit', { people: PEOPLE });
  const plan = change => { const now = model(); const start = bagText(now, { reader: 'Rav' }); return planBagText(now, start, change(start.text), { reader: 'Rav', people: PEOPLE }); };
  const kept = () => bagTabTree(model(), { reader: 'Rav' }).find(top => top.title === 'Sai').subs.find(sub => sub.title === 'Equipment');
  const was = bagText(model(), { reader: 'Rav' }).text;
  const line = /\[Inventory > Sai > Equipment\]\n(Purse: .*)\nHerb satchel/.exec(was)?.[1];
  assert.ok(line, was);
  assert.deepEqual(kept().rows.map(row => row.name), ['Herb satchel']);
  assert.equal(plan(text => text).payload, null, 'nothing changed');
  const set = plan(text => text.replace(`${line}\nHerb`, 'Purse: 45\nHerb'));
  assert.deepEqual([set.errors, set.payload], [[], { purses: [{ person: SAI.id, amount: 45 }] }]);
  const saved = await host.sdk.command('inventory.bagEdit', set.payload);
  assert.equal(saved.ok, true, saved.message);
  assert.match(saved.receipt.summary, /^Sai's purse is now 45 /);
  assert.deepEqual(purses(host), [100, 45, 0]);
  assert.deepEqual(kept().rows.map(row => row.name), ['Purse', 'Herb satchel']);
  assert.match(kept().rows[0].desc, /^45/);
  assert.equal(kept().count, 1, 'a purse is not a thing');
  await sameBag(t, host, 'set');
  assert.match(plan(text => text.replace('Purse: 45', 'Purse: lots')).errors[0].message, /Purse: write it like/);
  assert.match(plan(text => text.replace(/(Purse: 45.*)/, '$1\nPurse: 5')).errors[0].message, /Sai's purse is on line/);
});

// A container of the reader's called as one of their skills (rule mark `skillRoom`; owner, 22 Dec): its room is what the skill's description and
// rank say, the same in items.carry, the Bag's chips, the Edit and its preview, and the limit the narrator is told; the carry it has stays stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, stacksNamed, writePeople, indexOf } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { bagTree } from '../../../modules/inventory/bag-tree.js';
import { bagTabTree } from '../../../ui/select/bag-tree-view.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { SKILLS_FEATURE } from '../../../modules/skills/feature.js';

const WORDS = 'Stores unattended nonliving matter by focused touch; 20 more per rank; time runs on inside';
let writes = 0;
const setSkill = async (host, fields) => {
  const held = host.sdk.query('skills.list', {}).find(row => row.name === 'Hollow');
  const done = await host.sdk.command('skills.apply', { write: `wr_room${String(writes += 1).padStart(4, '0')}`, skills: [{ ...(held ? { id: held.id } : { name: 'Hollow' }), ...fields }] }, { cause: 'ui' });
  assert.equal(done.ok, true, done.message);
};
const limit = host => host.sdk.query('items.carry', {}).capacity;
const summaries = host => host.store.receipts().map(row => row.receipt?.summary ?? '').join('\n');
const qty = (host, name) => stacksNamed(host, name).reduce((sum, stack) => sum + stack.qty, 0);

/** A chat whose Bag has the box Hollow with 20 of its own, and the skill Hollow (`fields`; null: none). */
async function story(t, fields = { rank: 'Adept', description: WORDS }) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [skillsModule] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The road.', ['+ item Hollow | kind: bag']));
  const made = await host.sdk.command('inventory.bagEdit', { carriers: { set: [{ stack: stacksNamed(host, 'Hollow')[0].id, carry: 20 }] } });
  assert.equal(made.ok, true, made.message);
  if (fields) await setSkill(host, fields);
  return host;
}
// A rebuild and a reload give the state and the loads the live chat has.
async function same(t, host, label) {
  const picture = of => JSON.stringify([of.head().domains.inventory, of.head().domains.skills, of.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [skillsModule], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => { if (names.includes('skillRoom')) names.splice(names.indexOf('skillRoom'), 1); return setRuleMarks(index, names); };
  return () => { host.store.setRuleMarks = setRuleMarks; };
}
const editOf = host => {
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  return { model, start, plan: text => planBagText(model, start, text, { reader: 'Rav', people: [] }) };
};

test('each rank, up and down; no number and Skills off: the carry it has; nothing is written to the container', async t => {
  const host = await story(t, null);
  assert.equal(limit(host), 50, 'no skill of the name');
  for (const [n, rank] of ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend', 'Adept'].entries()) {
    await setSkill(host, { rank, description: WORDS });
    assert.equal(limit(host), 30 + 20 * (n === 7 ? 3 : n + 1), rank);
  }
  host.features.set(SKILLS_FEATURE, false);
  assert.equal(limit(host), 50, 'Skills off');
  host.features.set(SKILLS_FEATURE, true);
  await setSkill(host, { description: 'holds 5' });
  assert.equal(limit(host), 35, 'a changed number is followed at once');
  await setSkill(host, { description: 'quiet' });
  assert.equal(limit(host), 35, 'words with no number keep the last one');
  assert.equal(stacksNamed(host, 'Hollow')[0].carry, 20);
  await same(t, host, 'ranks');
  const plain = await story(t, { rank: 'Legend', description: 'keeps things 3 times a day' });
  assert.equal(limit(plain), 50);
});

test('the name: case, spaces and a renamed skill; not another bag, a mount or a companion\'s', async t => {
  const host = await story(t);
  await setSkill(host, { name: 'hOLLOW' });
  assert.equal(limit(host), 90);
  const id = host.sdk.query('skills.list', {})[0].id;
  assert.equal((await host.sdk.command('skills.apply', { write: 'wr_renamed1', skills: [{ id, name: 'Still  Vault' }] }, { cause: 'ui' })).ok, true);
  assert.equal(limit(host), 90, 'the name it had before');
  await writePeople(host, [{ id: 'npc_wren0001', name: 'Wren', withYou: true }]);
  await host.send('Go.', reply('Go.', ['+ item Leather pack | kind: bag', '+ item Still Vault | kind: bag | to: Wren']));
  assert.equal(limit(host), 100, 'a pack is a pack');
  assert.equal(stacksNamed(host, 'Still Vault')[0].owner, 'npc_wren0001');
  assert.equal(host.sdk.query('inventory.loads')[1].carriers.find(row => row.name === 'Still Vault').carry, 5, 'Wren\'s bag is no skill of yours');
  await setSkill(host, { name: 'Dun mare', description: 'holds 500' });
  await host.send('Buy.', reply('Bought.', ['+ item Dun mare | mount']));
  assert.equal(limit(host), 140, 'a mount carries what a mount does');
});

test('the Bag, the Edit and its preview agree; an untouched or unrelated Save writes no carry; a number typed over it is refused with the reason', async t => {
  const host = await story(t);
  await host.send('Take.', reply('Taken.', ['+ item Rope']));
  assert.equal(host.sdk.query('inventory.loads')[0].limit, 90);
  const { model, start, plan } = editOf(host);
  assert.match(start.text, /\[Inventory > Rav > Hollow \| 60\]/);
  const same1 = plan(start.text);
  assert.equal(same1.payload, null);
  assert.equal(textLoads(same1.parsed, model, 'Rav')[0].limit, 90);
  assert.match(JSON.stringify(bagTree(same1.parsed, { reader: 'Rav' })), /bag \+60, from your skill Hollow/);
  const moved = plan(start.text.replace(/^Rope.*\n/m, '').replace('Hollow | 60]', 'Hollow | 60]\nRope | 1 |'));
  assert.deepEqual([moved.errors, Object.keys(moved.payload)], [[], ['moves']]);
  assert.equal((await host.sdk.command('inventory.bagEdit', moved.payload)).ok, true);
  const [box] = stacksNamed(host, 'Hollow');
  assert.deepEqual([box.carry, stacksNamed(host, 'Rope')[0].in, limit(host)], [20, box.id, 90]);
  const typed = plan(start.text.replace('Hollow | 60]', 'Hollow | 75]'));
  assert.equal(typed.payload, null);
  assert.match(typed.errors[0].message, /holds 60 by your skill Hollow/);
  const renamed = plan(start.text.replace('Hollow | 60]', 'Old sack | 75]'));
  assert.deepEqual(renamed.payload.carriers, { set: [{ stack: box.id, carry: 75 }] }, 'called something else it is a plain bag');
  assert.equal((await host.sdk.command('inventory.bagEdit', { carriers: { set: [{ stack: box.id, carry: 7 }] } })).ok, true);
  assert.equal(limit(host), 90, 'a stored carry is what it has when no skill says');
  await same(t, host, 'edited');
});

test('room that shrinks loses nothing: you are over the limit, and the narrator is told the same number', async t => {
  const host = await story(t);
  await host.send('Take.', reply('Taken.', ['+ item Brick | qty: 80']));
  assert.doesNotMatch(summaries(host), /past what you can carry/);
  await setSkill(host, { rank: 'Novice' });
  const own = host.sdk.query('inventory.loads')[0];
  assert.deepEqual([own.limit, own.level, qty(host, 'Brick'), host.sdk.query('inventory.encumbrance').capacity], [50, 'over', 80, 50]);
  await host.send('On.', reply('On.', ['+ coin 1']));
  const told = JSON.stringify(host.st.requests.at(-1));
  assert.match(told, new RegExp(`${own.load}(?: of |/)50`));
  assert.doesNotMatch(told, /of 90/);
});

test('a story line is held to the skill\'s room; an older reply to the container\'s own, live and on Re-read', async t => {
  const take = reply('Taken.', ['+ item Brick | qty: 60']);
  const host = await story(t);
  await host.send('Take.', take);
  assert.doesNotMatch(summaries(host), /past what you can carry/);
  const old = await story(t);
  const restore = older(old);
  await old.send('Take.', take);
  restore();
  assert.match(summaries(old), /past what you can carry/);
  assert.equal((await old.sdk.reread(old.store.headIndex())).ok, true);
  assert.match(summaries(old), /past what you can carry/);
  await same(t, old, 'older');
});

test('a rank gained in the reply counts from its Continue on, as the Bag shows, and a Re-read keeps it; swipe and middle delete', async t => {
  const host = await story(t, { rank: 'Novice', progress: 99, description: WORDS });
  await host.send('I practise.', reply('You reach in.', ['~ practice Hollow — held it open | gain: 3']));
  assert.equal(limit(host), 70, 'Apprentice now');
  await host.cont(`\n\n${reply('More.', ['+ item Brick | qty: 60'])}`);
  const at = host.ctx.chat.length - 1;
  const notes = () => (summaries(host).match(/past what you can carry/g) ?? []).length;
  assert.equal(notes(), 0, 'judged by the 70 the Bag showed');
  const live = await same(t, host, 'continued');
  assert.equal((await host.sdk.reread(at)).ok, true);
  assert.deepEqual([notes(), limit(host), await same(t, host, 're-read') === live], [0, 70, true]);
  await host.swipe(reply('Other.', ['+ coin 1']));
  assert.equal(limit(host), 50);
  await host.st.swipeTo(at, 0);
  assert.equal(limit(host), 70);
  await host.send('Take.', reply('Next.', ['+ item Tile']));
  await host.st.deleteMessage(at);
  assert.equal(limit(host), 50, 'the rank went with its reply');
  assert.equal(qty(host, 'Tile'), 1);
  await same(t, host, 'middle delete');
  assert.equal((await host.sdk.reread(indexOf(host, 'Next.'))).ok, true);
  await same(t, host, 're-read after');
});

test('a skill changed before the take in the same block: the take is judged as the reply began, live and on Re-read; the Bag follows at once', async t => {
  const asked = [];
  const carry = { id: 'zz-carry', name: 'Carry', queries: { 'items.carry': (_state, args) => { if (args?.add) asked.push(args.rooms); return null; } } };
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [skillsModule, carry] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The road.', ['+ item Hollow | kind: bag']));
  await setSkill(host, { rank: 'Novice', description: WORDS });
  asked.length = 0;
  await host.send('Take.', reply('Taken.', ['+ item Tile']));
  assert.deepEqual(asked.splice(0), [[{ name: 'Hollow', room: 20 }]]);
  await host.send('(OOC: change the description of Hollow to: holds 500)', reply('Done.', ['~ skill Hollow | desc: holds 500', '+ item Brick | qty: 60']));
  assert.equal(limit(host), 530, 'the Bag follows at once');
  assert.deepEqual(asked.splice(0), [[{ name: 'Hollow', room: 20 }]]);
  const notes = () => (summaries(host).match(/past what you can carry/g) ?? []).length;
  assert.equal(notes(), 1);
  const live = await same(t, host, 'one block');
  assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
  assert.deepEqual([notes(), await same(t, host, 're-read') === live], [1, true]);
});

test('the Bag tab\'s bar says what the container holds of the skill\'s room, not of its own number', async t => {
  const host = await story(t);
  await host.send('Fill.', reply('Filled.', ['+ item Tin cup | weight: 6 | qty: 3 | in: Hollow']));
  const bar = bagTabTree(editOf(host).model, { reader: 'Rav' })[0].subs.find(sub => sub.title === 'Hollow');
  assert.equal(bar.tags[0].text, 'bag 18 / 60');
});

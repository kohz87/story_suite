// A container called as a skill, with Encumbered off (a take past the limit is refused): a take allows what the Bag shows, and a Re-read keeps what a
// line was decided by; and the Edit's preview shows the number the Save gives after a rename, a move or an add.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, stacksNamed, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { SKILLS_FEATURE } from '../../../modules/skills/feature.js';
import { FEATURE } from '../../../modules/inventory/state.js';

const WORDS = 'Stores unattended nonliving matter by focused touch; 20 more per rank; time runs on inside';
const WREN = 'npc_wren0001';
let writes = 0;
const setSkill = async (host, fields) => {
  const held = host.sdk.query('skills.list', {})[0];
  const done = await host.sdk.command('skills.apply', { write: `wr_dec${String(writes += 1).padStart(5, '0')}`, skills: [{ ...(held ? { id: held.id } : { name: 'Hollow' }), ...fields }] }, { cause: 'ui' });
  assert.equal(done.ok, true, done.message);
};
const limit = (host, n = 0) => host.sdk.query('inventory.loads')[n].limit;
const bricks = host => stacksNamed(host, 'Brick').reduce((sum, stack) => sum + stack.qty, 0);
const edit = async (host, payload) => { const done = await host.sdk.command('inventory.bagEdit', payload); assert.equal(done.ok, true, done.message); };

/** Hollow, a box with 20 of its own, and the skill Hollow at Adept (60): 90 in all. */
async function story(t, { encumbered = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [skillsModule] });
  t.after(() => host.close());
  host.features.set(FEATURE.encumbrance, encumbered);
  await host.send('Hello.', reply('The road.', ['+ item Hollow | kind: bag']));
  await edit(host, { carriers: { set: [{ stack: stacksNamed(host, 'Hollow')[0].id, carry: 20 }] } });
  await setSkill(host, { rank: 'Adept', description: WORDS });
  return host;
}
async function keeps(host, count, label) {
  const live = JSON.stringify(host.head().domains.inventory);
  host.store.rebuild();
  assert.equal(JSON.stringify(host.head().domains.inventory), live, `${label}: a rebuild`);
  for (const again of ['a Re-read', 'a second Re-read']) {
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(bricks(host), count, `${label}: ${again}`);
  }
}

test('an Edit, then Continue: the take allows what the Bag shows, and a Re-read keeps it', async t => {
  const host = await story(t);
  await host.send('Go.', reply('Go.', ['+ coin 1']));
  await setSkill(host, { description: 'holds 200' });
  assert.equal(limit(host), 230);
  await host.cont(`\n\n${reply('More.', ['+ item Brick | qty: 150'])}`);
  assert.equal(bricks(host), 150);
  await keeps(host, 150, 'Edit');
  await host.cont(`\n\n${reply('And more.', ['+ item Brick | qty: 99'])}`);
  assert.equal(bricks(host), 150, 'past the 230 the Bag shows');
});

test('a hand rank edit, then Continue: the same', async t => {
  const host = await story(t);
  await host.send('Go.', reply('Go.', ['+ coin 1']));
  await setSkill(host, { rank: 'Legend' });
  assert.equal(limit(host), 170);
  await host.cont(`\n\n${reply('More.', ['+ item Brick | qty: 100'])}`);
  assert.equal(bricks(host), 100);
  await keeps(host, 100, 'rank');
});

test('Skills switched off, then Re-read: what was taken stays; switched on again, a take it did not decide stays too', async t => {
  const host = await story(t);
  await host.send('Take.', reply('Taken.', ['+ item Brick | qty: 60']));
  assert.equal(bricks(host), 60);
  host.features.set(SKILLS_FEATURE, false);
  assert.equal(limit(host), 50);
  await keeps(host, 60, 'Skills off');
  await host.send('Take.', reply('More.', ['+ item Brick | qty: 1']));
  assert.equal(bricks(host), 60, 'a new take is held to the Bag\'s own carry');

  const small = await story(t);
  await setSkill(small, { description: 'holds 5' });
  small.features.set(SKILLS_FEATURE, false);
  await small.send('Take.', reply('Taken.', ['+ item Brick | qty: 40']));
  small.features.set(SKILLS_FEATURE, true);
  assert.equal(limit(small), 35);
  await keeps(small, 40, 'Skills on again');
});

test('the preview equals the Save: a rename, a move, a new header, the skill\'s other name', async t => {
  const cases = [
    ['renamed, the number untouched', text => text.replace('Hollow | 60]', 'Old sack | 60]'), [50]],
    ['renamed, a number typed', text => text.replace('Hollow | 60]', 'Old sack | 75]'), [105]],
    ['moved to Wren', text => text.replace('[Inventory > Rav > Hollow | 60]', '[Inventory > Wren > Hollow | 60]'), [30, 50]],
    ['another bag renamed to the skill', text => text.replace('Satchel | 5]', 'Hollow | 5]'), [90], { gone: true, satchel: true }],
    ['a new one of the name', text => `${text}\n\n[Inventory > Rav > Hollow | 60]`, [90], { gone: true }],
    ['the skill\'s new name', text => text.replace('Hollow | 60]', 'Vault | 60]'), [90], { vault: true }],
  ];
  for (const [label, change, wanted, { satchel = false, gone = false, vault = false } = {}] of cases) {
    const host = await story(t, { encumbered: true });
    await writePeople(host, [{ id: WREN, name: 'Wren', withYou: true }]);
    if (satchel) await host.send('Take.', reply('Taken.', ['+ item Satchel | kind: bag']));
    if (gone) await edit(host, { table: { delete: [stacksNamed(host, 'Hollow')[0].id] } });
    if (vault) await setSkill(host, { name: 'Vault' });
    const people = [{ id: WREN, name: 'Wren' }];
    const model = host.sdk.query('inventory.bagEdit', { people });
    const start = bagText(model, { reader: 'Rav' });
    const text = change(start.text);
    assert.notEqual(text, start.text, label);
    const plan = planBagText(model, start, text, { reader: 'Rav', people });
    assert.deepEqual(plan.errors, [], label);
    const shown = Object.fromEntries(textLoads(plan.parsed, model, 'Rav').map(row => [row.owner, row.limit]));
    await edit(host, plan.payload);
    const loads = host.sdk.query('inventory.loads');
    for (const row of loads) if (shown[row.owner] !== undefined) assert.equal(shown[row.owner], row.limit, `${label}: ${row.owner}`);
    wanted?.forEach((number, n) => assert.equal(loads[n].limit, number, `${label}: ${loads[n].owner}`));
  }
});

test('a number typed over what a skill says is refused wherever the skill\'s name goes', async t => {
  const host = await story(t);
  await setSkill(host, { name: 'Vault' });
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  const plan = text => planBagText(model, start, text, { reader: 'Rav', people: [] });
  for (const text of [start.text.replace('Hollow | 60]', 'Vault | 75]'), `${start.text}\n\n[Inventory > Rav > Vault | 75]`]) {
    const { payload, errors } = plan(text);
    assert.equal(payload, null);
    assert.match(errors.map(error => error.message).join(), /Vault holds 60 by your skill Vault/);
  }
});

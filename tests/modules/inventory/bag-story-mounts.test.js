// The story's mounts and carts in the Bag (made-up people and animals): written as carrier headers under whoever has them or the place they
// are stabled, with the carry limit's own number; an unchanged Save does nothing; a moved header is the reader's `mounts.edit`; a header
// left out takes the mount away; nothing may be written under one; a name the Bag has gets "(2)"; Mounts off shows none; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, stacksNamed, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { bagTree } from '../../../modules/inventory/bag-tree.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { mountHeaders } from '../../../modules/inventory/bag-text-mounts.js';
import { stabledAt } from '../../../modules/inventory/story-mounts.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';
import { MOUNTS_FEATURE } from '../../../modules/scene/mounts.js';
import { CARRY_MAX } from '../../../modules/inventory/state.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const LINES = [
  '+ mount Piebald ox | kind: ox | where: with the party',
  '+ mount Peat handcart | kind: cart | carry: 60 | where: stabled at the Reed Barn',
  '+ mount Nettle | kind: pony | where: ridden by Wren',
  '+ item Rope x2',
];

async function story(t, { lines = LINES, settings = {} } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [], settings });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
  await writePeople(host, [WREN]);
  await host.send('Go.', reply('Loaded.', lines));
  return host;
}

const modelOf = host => host.sdk.query('inventory.bagEdit', { people: [{ id: WREN.id, name: WREN.name }] });
const rows = host => host.sdk.query('mounts.list').map(row => [row.name, row.where]);
const headers = text => text.split('\n').filter(line => line.startsWith('['));
function planned(host, change = text => text) {
  const model = modelOf(host);
  const start = bagText(model, { reader: 'Marlow' });
  const text = change(start.text);
  return { model, start, text, plan: planBagText(model, start, text, { reader: 'Marlow', people: model.people }) };
}
const port = host => ({ command: (type, payload) => host.sdk.command(type, payload) });
async function save(host, change) {
  const { plan } = planned(host, change);
  assert.deepEqual(plan.errors, []);
  const answer = await saveBagText(port(host), plan.payload, plan.mounts);
  assert.notEqual(answer?.ok, false, answer?.message);
  return plan;
}
async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.scene.mounts, from.head().domains.inventory, from.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}
// The header of `name` taken out, then written again under `root`.
const moved = (name, root) => text => {
  const line = headers(text).find(row => row.includes(`> ${name} |`));
  const number = line.slice(line.lastIndexOf('|'));
  return `${text.replace(line, '')}\n\n[${root} > ${name} ${number}`;
};

test('the text writes each mount under whoever has it or where it is stabled, with the carry limit\'s number', async t => {
  const host = await story(t);
  const { model, start, plan } = planned(host);
  const ox = model.storyMounts.find(row => row.name === 'Piebald ox').carry;
  const pony = model.storyMounts.find(row => row.name === 'Nettle').carry;
  assert.deepEqual(model.mounts.map(row => row.name), ['Piebald ox'], 'only yours add to your limit: Nettle is Wren\'s (owner 15 Dec)');
  assert.deepEqual(headers(start.text), ['[Inventory > Marlow]', '[Inventory > Marlow > Equipment]', `[Inventory > Marlow > Piebald ox | ${ox}]`,
    '[Inventory > Wren | 30]', '[Inventory > Wren > Equipment]', `[Inventory > Wren > Nettle | ${pony}]`, '[Place > Reed Barn > Peat handcart | 60]'].map(line => line.replace('Reed Barn', 'the Reed Barn')));
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []], 'unchanged text: no ops, no new item');
  const loads = textLoads(plan.parsed, model, 'Marlow');
  const real = host.sdk.query('inventory.loads');
  assert.deepEqual(loads.map(row => [row.name, row.load, row.limit]), [['Marlow', real[0].load, real[0].limit], ['Wren', real[1].load, real[1].limit]], 'the preview\'s loads are the Bag\'s');
  assert.equal(real[1].limit, real[1].base + pony, 'Nettle, ridden by Wren, adds to Wren\'s limit');
  assert.ok(!real[0].carriers.some(row => row.name === 'Nettle') && real[0].carriers.some(row => row.name === 'Piebald ox'), 'and not to yours');
  const tags = bagTree(plan.parsed, { reader: 'Marlow', people: model.people }).flatMap(top => top.subs.map(sub => [top.title, sub.title, sub.tags[0].text]));
  assert.deepEqual(tags, [['Marlow', 'Piebald ox', `mount +${ox}`], ['Wren', 'Nettle', `mount +${pony}`], ['Place › the Reed Barn', 'Peat handcart', 'mount +60, stabled']]);
});

test('moving a mount\'s header changes where through mounts.edit; a typed number is ignored; a header left out takes the mount away', async t => {
  const host = await story(t);
  const before = stacksNamed(host, 'Peat handcart').length;
  const toMe = await save(host, moved('Peat handcart', 'Inventory > Marlow'));
  assert.deepEqual([toMe.payload, toMe.mounts], [null, [{ mount: 'Peat handcart', where: '' }]]);
  await save(host, moved('Piebald ox', 'Place > Low Ford'));
  await save(host, moved('Peat handcart', 'Inventory > Wren'));
  assert.deepEqual(rows(host), [['Piebald ox', 'Low Ford'], ['Peat handcart', 'led by Wren'], ['Nettle', 'ridden by Wren']]);
  await save(host, moved('Nettle', "Place > Travellers' Rest"));
  assert.equal(rows(host)[2][1], "stabled at Travellers' Rest", 'a name that reads as travelling is written as stabled');
  assert.match(planned(host).start.text, /\[Place > Travellers' Rest > Nettle \| \d+\]/);
  const number = planned(host, text => text.replace('Peat handcart | 60', 'Peat handcart | 900')).plan;
  assert.deepEqual([number.errors, number.payload, number.mounts], [[], null, []]);
  assert.equal([...number.parsed.carriers.values()].find(row => row.story === 'Peat handcart').carry, 60);
  const gone = planned(host, text => text.split('\n').filter(line => !line.includes('Piebald ox')).join('\n')).plan;
  assert.deepEqual([gone.errors, gone.payload, gone.mounts], [[], null, [{ mount: 'Piebald ox', remove: true }]]);
  assert.equal(rows(host).length, 3);
  assert.equal(stacksNamed(host, 'Peat handcart').length, before, 'no carrier item was made');
  assert.equal(Object.keys(host.head().domains.inventory.stacks).length, 1, 'only the rope');
  await same(t, host, 'moved');
});

test('a mount\'s description and age stand after its number, are shown under its bar, and are changed, cleared and renamed there', async t => {
  const host = await story(t, { lines: ['~ time March 10, 1203, 9:00 am', '+ mount Grey filly | kind: horse | where: with the party | desc: quick | age: 19 months', '+ mount Burr | kind: mule | where: stabled at Low Ford | age: 9', '+ mount Rime | kind: horse | desc: base'] });
  const { start, plan } = planned(host);
  assert.deepEqual(headers(start.text).filter(line => /filly|Burr|Rime/.test(line)), ['[Inventory > Marlow > Grey filly | 40 | quick | age: 19 months]', '[Inventory > Marlow > Rime | 40 | base |]', '[Place > Low Ford > Burr | 50 | | age: 9 years]']);
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []], 'unchanged text changes nothing');
  assert.deepEqual(bagTree(plan.parsed, { reader: 'Marlow' }).flatMap(top => top.subs.map(sub => sub.about)), ['19 months · quick', 'base', '9 years']);
  const edit = await save(host, text => text.replace('Grey filly | 40 | quick | age: 19 months', 'Sleet | 40 | quick, one white sock | age: 4').replace('| 50 | | age: 9 years', '| 50'));
  assert.deepEqual(edit.mounts, [{ mount: 'Grey filly', name: 'Sleet', desc: 'quick, one white sock', age: '4' }, { mount: 'Burr', age: '' }]);
  assert.deepEqual(host.sdk.query('mounts.list').map(row => [row.name, row.desc, row.age]), [['Sleet', 'quick, one white sock', '4 years'], ['Burr', undefined, undefined], ['Rime', 'base', undefined]]);
  assert.match(planned(host, text => text.replace('age: 4 years', 'age: ancient')).plan.errors[0].message, /^Line \d+: an animal's age is like/);
  assert.match(planned(host, text => text.replace('white sock', 'x'.repeat(310))).plan.errors[0].message, /at most 300 characters/);
  assert.match(planned(host, text => `${text}\n\n[Inventory > Marlow > Leather pack | 10 | old]`).plan.errors[0].message, /only a mount or cart of the story/);
  await same(t, host, 'told');
});

test('a move goes with the rest of the Save', async t => {
  const host = await story(t);
  const plan = await save(host, text => moved('Piebald ox', 'Place > Low Ford')(text.replace('Rope | 2 |', 'Rope | 3 |')));
  assert.ok(plan.payload.table.edit.length);
  assert.equal(stacksNamed(host, 'Rope')[0].qty, 3);
  assert.equal(rows(host)[0][1], 'Low Ford');
});

test('a story mount goes right under a person or a place, once (what is written under it is its load: cartload-bag.test.js)', async t => {
  const host = await story(t);
  const errorsOf = change => planned(host, change).plan.errors.map(error => error.message.replace(/^Line \d+: /, ''));
  const under = line => text => text.replace(/(\[Inventory > Marlow > Piebald ox \| \d+\])/, `$1\n${line}`);
  assert.deepEqual(errorsOf(text => `${text}\n\n[Inventory > Marlow > Leather pack | 10]\n\n[Inventory > Marlow > Leather pack > Nettle | 30]`).slice(0, 1), ['Nettle is a story mount: it goes right under a person or a place.']);
  assert.match(errorsOf(text => `${text}\n\n[Place > Low Ford > Nettle]`)[0], /^Nettle is a story mount and is on line \d+ already: write it once\.$/);
  assert.deepEqual(planned(host, under('Salt | 1 |')).plan.mounts, []);
});

test('a mount whose name has no mount word is still a mount, with or without its number', async t => {
  const host = await story(t, { lines: ['+ mount Bramble | kind: mule | where: stabled at Low Ford'] });
  const { plan } = planned(host, text => text.replace(/\[Place > Low Ford > Bramble \| \d+\]/, '[Inventory > Marlow > Bramble]'));
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, [{ mount: 'Bramble', where: '' }]]);
  assert.equal([...planned(host).plan.parsed.carriers.values()][0].kind, 'mount');
});

test('a Bag-made carrier or item with a story mount\'s name: the mount is written "Name (2)" and nothing collides', async t => {
  const host = await story(t, { lines: ['+ mount Piebald ox | kind: ox'] });
  const added = await host.sdk.command('inventory.bagEdit', { containers: { add: [{ ref: 'c1', name: 'Piebald ox', carry: 20, mount: true }] } });
  assert.equal(added.ok, true, added.message);
  const { start, plan } = planned(host);
  assert.match(start.text, /\[Inventory > Marlow > Piebald ox \| 20\]/);
  assert.match(start.text, /\[Inventory > Marlow > Piebald ox \(2\) \| \d+\]/);
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []]);
  const away = planned(host, moved('Piebald ox (2)', 'Place > Low Ford')).plan;
  assert.deepEqual([away.errors, away.payload, away.mounts], [[], null, [{ mount: 'Piebald ox', where: 'Low Ford', placed: true }]]);
});

test('Mounts off shows none', async t => {
  const host = await story(t);
  host.features.set(MOUNTS_FEATURE, false);
  const model = modelOf(host);
  assert.equal(Object.hasOwn(model, 'storyMounts'), false);
  const start = bagText(model, { reader: 'Marlow' });
  assert.deepEqual([Object.keys(start), /Piebald|Nettle|handcart/.test(start.text)], [['text', 'refs'], false]);
});

test('names and places', () => {
  const made = mountHeaders([{ name: 'Old > Bess', carry: 5000 }, { name: 'Rope', carry: 3 }], ['rope', 'Rope (2)']);
  assert.deepEqual(made.map(row => [row.shown, row.names]), [['Old › Bess', ['old › bess']], ['Rope (3)', ['rope (3)']]]);
  assert.ok(made[0].carry <= CARRY_MAX);
  assert.equal(stabledAt('Low Ford'), 'Low Ford');
});

test('a refusal after part was saved says so', async () => {
  const port = { command: async type => (type === 'mounts.edit' ? { ok: false, message: 'No.' } : { ok: true }) };
  assert.deepEqual(await saveBagText(port, {}, [{ mount: 'A', where: '' }]), { ok: false, message: 'No. The rest of the Bag was saved: close this window and open Edit again.', stale: true });
  assert.deepEqual(await saveBagText(port, null, [{ mount: 'A', where: '' }]), { ok: false, message: 'No.' });
});

test('a story mount\'s header renamed in place renames that mount (two at once too): no Bag-made one, the carry limit stays; a header left out with a new bag elsewhere takes the mount away', async t => {
    const host = await story(t);
    const limit = () => host.sdk.query('inventory.loads').map(row => row.limit).join(',');
    const before = limit();
    const plan = await save(host, text => text.replace('Piebald ox |', 'Grey ox |'));
    assert.deepEqual(plan.mounts, [{ mount: 'Piebald ox', name: 'Grey ox' }]);
    assert.equal(plan.payload, null, 'no carrier is made');
    assert.deepEqual(rows(host).map(([name]) => name).sort(), ['Grey ox', 'Nettle', 'Peat handcart']);
    assert.equal(limit(), before, 'the carry limit is unchanged');
    const both = await save(host, text => text.replace('Grey ox |', 'Dun ox |').replace('Peat handcart |', 'Ash handcart |'));
    assert.deepEqual(both.mounts.map(row => row.name).sort(), ['Ash handcart', 'Dun ox']);
    assert.equal(limit(), before);
    // (renamed while a line is added above it, and renamed while moved: still that mount, never a second one)
    const added = await save(host, text => text.replace('[Inventory > Marlow]', '[Inventory > Marlow]\nSalt | 1 |').replace('Dun ox |', 'Old ox |'));
    assert.deepEqual(added.mounts, [{ mount: 'Dun ox', name: 'Old ox' }]);
    assert.equal(limit(), before);
    const moved = await save(host, text => text.replace(/\[Place > [^\]\n]*> Ash handcart \| (\d+)\]/u, '[Inventory > Marlow > Old handcart | $1]'));
    assert.deepEqual(moved.mounts.map(row => [row.mount, row.name]), [['Ash handcart', 'Old handcart']]);
    assert.deepEqual(rows(host).map(([name]) => name).sort(), ['Nettle', 'Old handcart', 'Old ox']);
    await save(host, text => text.replace('Old ox |', 'Dun ox |'));
    // (the ox's header left out and a new bag written elsewhere: the bag is new, the ox is gone)
    const swapped = await save(host, text => text.split('\n').filter(line => !line.startsWith('[Inventory > Marlow > Dun ox')).join('\n') + '\n\n[Inventory > Marlow > Leather pack | 10]');
    assert.deepEqual(swapped.mounts, [{ mount: 'Dun ox', remove: true }]);
    assert.ok(swapped.payload?.containers?.add?.some(row => row.name === 'Leather pack'), JSON.stringify(swapped.payload));
    assert.ok(!rows(host).some(([name]) => name === 'Dun ox'));
    await same(t, host, 'renamed');
});

test('a companion\'s mount the story writes as "with the party, ridden by" them stays under them', async t => {
  const host = await story(t, { lines: ['+ mount Nettle | kind: pony | where: with the party, ridden by Wren', '+ mount Piebald ox | kind: ox | where: Low Ford, led by Wren', '+ mount Dun | kind: horse | where: with the party, ridden by Marlow'] });
  const { start, plan } = planned(host);
  const top = headers(start.text);
  assert.ok(top.some(line => line.startsWith('[Inventory > Wren > Nettle |')), top.join(' / '));
  assert.ok(top.some(line => line.startsWith('[Inventory > Wren > Piebald ox |')), 'a place first, then who leads it');
  assert.ok(top.some(line => line.startsWith('[Inventory > Marlow > Dun |')), 'the reader\'s own stays the reader\'s');
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []], 'unchanged text: no ops');
});

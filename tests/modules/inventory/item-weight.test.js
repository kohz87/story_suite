// The narrator gives a new item its weight (owner, 21 Dec; rule mark `itemWeight`): `+ item Bathtub | weight: 30` sets the weight of the def the line
// creates, counted in the carry check the line asks and in the Bag's loads. A pack's item, an item already known (first line wins), the reader's Edit,
// coins, a mount or cart (by its name too: "Packhorse") and a weight that is no whole number 0..99 are left as they were; a story item made a mount or cart
// later loses it; an older reply's label is unused; a swipe, a rebuild and a reload agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, same } from './bag-flow.helpers.js';
import { world, defOf } from './gear-start.helpers.js';
import { lineWeight } from '../../../modules/inventory/story-parts/item-weight.js';

const RPG = { features: { 'story-block.rpg': true } };
async function open(t, settings = RPG) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [], settings });
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    return host;
}
const weightOf = (host, name) => Object.values(host.head().domains.inventory.defs).find(def => def.name === name)?.weight;
const qtyOf = (host, name) => host.sdk.query('inventory.items').filter(item => item.name === name).reduce((sum, item) => sum + item.qty, 0);
const load = host => host.sdk.query('inventory.loads').find(row => row.owner === 'party');
const summaries = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
const withoutMark = host => {
    const { setRuleMarks } = host.store;
    // (in place: the capture reads the same list the record keeps)
    host.store.setRuleMarks = (index, names) => {
        if (names.includes('itemWeight')) names.splice(names.indexOf('itemWeight'), 1);
        return setRuleMarks(index, names);
    };
};

test('the label is a whole number 0..99; anything else is no weight', () => {
    const line = weight => ({ kind: 'item', op: '+', name: 'X', text: '', labels: weight === undefined ? {} : { weight } });
    assert.deepEqual(['30', ' 6 ', '0', '99'].map(word => lineWeight(line(word))), [30, 6, 0, 99]);
    assert.deepEqual(['100', '-1', '6.5', '30 kg', 'heavy', '', '1e2', undefined].map(word => lineWeight(line(word))), [null, null, null, null, null, null, null, null]);
});

test('a new item takes its line\'s weight, counted in the Bag\'s load and the line\'s own carry check; the first weight named wins', async t => {
    const host = await open(t);
    await host.send('Camp.', reply('You buy a camping kit.', ['+ item Camping kit | weight: 6 | note: oiled canvas']));
    assert.equal(weightOf(host, 'Camping kit'), 6);
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Camping kit').note, 'oiled canvas', 'the weight is no note');
    assert.equal(load(host).load, 6);
    await host.send('Inn.', reply('They sell you a bathtub.', ['+ item Bathtub | weight: 30', '+ item Bathtub | weight: 2']));
    assert.equal(weightOf(host, 'Bathtub'), 30, 'named again in the same reply: the first weight stands');
    assert.equal(qtyOf(host, 'Bathtub'), 2);
    assert.deepEqual([load(host).load, load(host).encumbered], [66, true]);
    assert.match(summaries(host), /Bathtub\.[^\n]*past what you can carry/, 'the line\'s own carry check counted the 30');
    await host.send('Later.', reply('Another tub.', ['+ item Bathtub | weight: 5']));
    assert.equal(weightOf(host, 'Bathtub'), 30, 'a later line never changes it');
    await same(t, host, 'weights');
});

test('left as they were: an item already known, the reader\'s Edit, bad numbers and coins', async t => {
    const host = await open(t);
    await host.send('Go.', reply('Rope and a crate.', ['+ item Rope', '+ item Crate']));
    const crate = host.sdk.query('inventory.items').find(item => item.name === 'Crate').stack;
    assert.equal((await host.sdk.command('inventory.edit', { stack: crate, weight: 12 })).ok, true);
    await host.send('More.', reply('More of each.', ['+ item Rope | weight: 9', '+ item Crate | weight: 1', '+ item Anvil | weight: 100', '+ item Sack | weight: 6.5', '+ item Plank | weight: 4 kg', '+ item Gold coins | qty: 3 | weight: 5']));
    assert.deepEqual(['Rope', 'Crate', 'Anvil', 'Sack', 'Plank'].map(name => weightOf(host, name)), [undefined, 12, undefined, undefined, undefined]);
    assert.deepEqual(['Rope', 'Crate', 'Anvil', 'Sack', 'Plank'].map(name => qtyOf(host, name)), [2, 2, 1, 1, 1], 'every line still reads');
    assert.equal(Object.values(host.head().domains.inventory.defs).some(def => /gold/i.test(def.name)), false, 'the currency\'s coins go to the wallet');
    await same(t, host, 'left alone');
});

test('a pack\'s item keeps the pack\'s weight', async t => {
    const host = await world(t, { packs: true, items: [{ name: 'Anvil', kind: 'goods', weight: 50 }, { name: 'Feather', kind: 'goods' }] });
    await host.send('Go.', reply('Loot.', ['+ item Anvil | weight: 3', '+ item Feather | weight: 20']));
    assert.deepEqual([defOf(host, 'Anvil').weight, defOf(host, 'Feather').weight], [50, undefined]);
});

test('with Encumbered off, a new item too heavy to carry is refused, as any item past the limit is', async t => {
    const host = await open(t, { features: { 'story-block.rpg': true, 'story-block.encumbrance': false } });
    await host.send('Inn.', reply('A bathtub and a pebble.', ['+ item Bathtub | weight: 40', '+ item Pebble | weight: 0']));
    assert.deepEqual([qtyOf(host, 'Bathtub'), qtyOf(host, 'Pebble')], [0, 1]);
    assert.ok(host.turn.problems().some(row => /cannot carry/.test(row.reason)), 'the Bathtub line is refused with the Bag\'s reason');
    await host.send('Later.', reply('A smaller tub.', ['+ item Bathtub | weight: 10']));
    assert.deepEqual([qtyOf(host, 'Bathtub'), weightOf(host, 'Bathtub')], [1, 10], 'the refused line left no item behind: the next line makes it anew');
    await same(t, host, 'refused');
});

test('a mount or cart made by an item line takes no weight: it carries, it is not carried', async t => {
    const host = await open(t, { features: { 'story-block.rpg': true, 'story-block.encumbrance': false } });
    await host.send('Yard.', reply('A handcart and a mule.', ['+ item Handcart | mount | weight: 40', '+ item Mule | weight: 60']));
    assert.deepEqual([qtyOf(host, 'Handcart'), qtyOf(host, 'Mule')], [1, 1]);
    assert.deepEqual([weightOf(host, 'Handcart'), weightOf(host, 'Mule')], [undefined, undefined]);
});

test('a name that reads as a mount or cart takes no weight, though the line makes no mount of it', async t => {
    const host = await open(t);
    await host.send('Yard.', reply('A packhorse and a wheelbarrow.', ['+ item Packhorse | weight: 60', '+ item Wheelbarrow | weight: 40', '+ item Sawhorse | weight: 15', '+ item Horseshoe | weight: 2']));
    assert.deepEqual(['Packhorse', 'Wheelbarrow', 'Sawhorse', 'Horseshoe'].map(name => weightOf(host, name)), [undefined, undefined, undefined, 2]);
    assert.equal(load(host).load, 5);
    await same(t, host, 'mount names');
});

test('a weighted story item made a mount or cart later weighs as a mount does; a weight the reader sets after that stays', async t => {
    const host = await open(t);
    await host.send('Yard.', reply('A trolley and a sled.', ['+ item Trolley | weight: 40', '+ item Sled | weight: 30']));
    assert.equal(load(host).load, 70);
    await host.send('Rig.', reply('You rig them to haul.', ['~ item Trolley | mount', '+ item Sled | mount']));
    assert.deepEqual([weightOf(host, 'Trolley'), weightOf(host, 'Sled')], [undefined, undefined]);
    assert.equal(load(host).load, 3, 'the trolley and the sleds (the second one gained) weigh 1 each, as any mount does');
    const trolley = host.sdk.query('inventory.items').find(item => item.name === 'Trolley').stack;
    assert.equal((await host.sdk.command('inventory.edit', { stack: trolley, weight: 7 })).ok, true);
    await host.send('Again.', reply('The trolley again.', ['~ item Trolley | mount']));
    assert.equal(weightOf(host, 'Trolley'), 7, 'already a mount: the reader\'s number stays');
    await same(t, host, 'made mounts');
});

test('an older reply (no mark) making a weighted item a mount leaves its weight', async t => {
    const host = await open(t);
    withoutMark(host);
    await host.send('Go.', reply('A crate.', ['+ item Crate']));
    const crate = host.sdk.query('inventory.items').find(item => item.name === 'Crate').stack;
    assert.equal((await host.sdk.command('inventory.edit', { stack: crate, weight: 12 })).ok, true);
    await host.send('Rig.', reply('The crate on wheels.', ['~ item Crate | mount', '+ item Packhorse | weight: 60']));
    assert.deepEqual([weightOf(host, 'Crate'), weightOf(host, 'Packhorse')], [12, undefined]);
    await same(t, host, 'older mount');
});

test('an older reply (no mark) leaves the label unused; a swipe takes the weight away and the new reply\'s stands', async t => {
    const host = await open(t);
    withoutMark(host);
    await host.send('Old.', reply('A tub.', ['+ item Bathtub | weight: 30']));
    assert.equal(weightOf(host, 'Bathtub'), undefined);
    assert.deepEqual([qtyOf(host, 'Bathtub'), load(host).load], [1, 1]);
    await same(t, host, 'older reply');
    const marked = await open(t);
    await marked.send('New.', reply('A kit.', ['+ item Camping kit | weight: 6']));
    await marked.swipe(reply('A heavier kit.', ['+ item Camping kit | weight: 9']));
    assert.deepEqual([weightOf(marked, 'Camping kit'), load(marked).load], [9, 9]);
    await marked.swipe(reply('No kit.', ['+ coin 1']));
    assert.equal(weightOf(marked, 'Camping kit'), undefined);
    await same(t, marked, 'swipes');
});

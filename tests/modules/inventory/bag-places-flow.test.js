// Containers and things left at a place through the real pipeline (B2): the change lines, the Bag's groups, the carry load, and replay equal to
// live after a swipe, a middle delete, a rewind, a reload and a Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, bag, shape, same, indexOf, notUsed, stacksNamed } from './bag-flow.helpers.js';

async function camp(t) {
    const host = await fresh(t);
    await host.send('Kit.', reply('Kit.', ['+ item Pack', '+ item Wool blanket | qty: 3']));
    await host.send('Arrows.', reply('Fletching.', ['+ item Quiver | in: Pack', '+ item Arrows x12 | in: Quiver']));
    await host.send('Rest.', reply('Camp.', ['- item Wool blanket ×2 | left at: the Stray Oar']));
    return host;
}

test('containers nest two deep, a gain joins what is in the container, and a loose gain stays loose', async t => {
    const host = await camp(t);
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12]]', 'Wool blanket x1']);
    await host.send('More.', reply('More.', ['+ item Arrows | qty: 3 | in: Quiver', '+ item Arrows | qty: 2']));
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x15]]', 'Arrows x2', 'Wool blanket x1']);
    await same(t, host, 'nested');
});

test('a third level and a container nobody carries leave the item loose and say why', async t => {
    const host = await camp(t);
    await host.send('Deeper.', reply('Deeper.', ['+ item Pouch | in: Quiver', '+ item Bead | in: Pouch', '+ item Flint | in: Chest']));
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12, Pouch x1]]', 'Bead x1', 'Flint x1', 'Wool blanket x1']);
    assert.deepEqual(notUsed(host), ['Items can sit at most 2 containers deep, so it is carried loose', 'You carry no Chest to put it in, so it is carried loose']);
});

test('left at a place and picked up again: off the load and the narrator\'s Carried list, then back', async t => {
    const host = await camp(t);
    assert.deepEqual(shape(host).left, ['Stray Oar: Wool blanket x2']);
    const carried = () => host.sdk.query('inventory.items').filter(item => item.name === 'Wool blanket').map(item => item.qty);
    assert.deepEqual(carried(), [1]);
    await host.send('Gone?', reply('Gone.', ['- item Wool blanket | qty: 2']));
    assert.deepEqual(carried(), [1], 'what was left is not there to lose');
    await host.send('Back.', reply('Back.', ['~ place Stray Oar', '+ item Wool blanket | qty: 1 | from: the Stray Oar']));
    assert.deepEqual([shape(host).left, carried()], [['Stray Oar: Wool blanket x1'], [2]]);
    await host.send('All.', reply('All.', ['+ item Wool blanket | qty: 2 | from: stray oar']));
    assert.deepEqual([shape(host).left, carried()], [[], [4]], 'what is there is picked up and the rest is gained');
    await same(t, host, 'picked up');
});

test('a container left somewhere takes what is in it, and picking it up brings it back', async t => {
    const host = await camp(t);
    await host.send('Drop.', reply('Drop.', ['~ item Pack | left at: Gull Steps']));
    assert.deepEqual(shape(host).carried, ['Wool blanket x1']);
    assert.deepEqual(shape(host).left, ['Gull Steps: Arrows x12, Pack x1, Quiver x1', 'Stray Oar: Wool blanket x2']);
    await host.send('Take.', reply('Take.', ['~ place Gull Steps', '+ item Pack | from: Gull Steps']));
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12]]', 'Wool blanket x1']);
    await same(t, host, 'back');
});

test('a container that is gone leaves what was in it loose', async t => {
    const host = await camp(t);
    await host.send('Torn.', reply('Torn.', ['- item Pack']));
    assert.deepEqual(shape(host).carried, ['Quiver[Arrows x12]', 'Wool blanket x1']);
    await same(t, host, 'gone');
});

test('swipe, swipe back, middle delete, rewind and Re-read keep the Bag equal to a rebuild and a reload', async t => {
    const host = await camp(t);
    const start = await same(t, host, 'start');
    const last = host.ctx.chat.length - 1;
    await host.swipe(reply('Other.', ['+ coin 2']));
    assert.deepEqual(shape(host).left, []);
    await same(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    assert.equal(await same(t, host, 'swiped back'), start);
    assert.equal((await host.turn.reread(indexOf(host, 'Fletching.'))).ok, true);
    await same(t, host, 're-read');
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12]]', 'Wool blanket x1']);
    // the reply that made the Pack goes: the Quiver's `in` has no Pack any more, and it is loose
    await host.st.deleteMessage(indexOf(host, 'Kit.\n'));
    await same(t, host, 'middle delete');
    assert.equal(stacksNamed(host, 'Pack').length, 0);
    assert.deepEqual(shape(host).carried, ['Quiver[Arrows x12]']);
});

test('the Bag Edit puts an item in a container and takes it out; a left item is not worn, used or handed over', async t => {
    const host = await camp(t);
    const [loose] = stacksNamed(host, 'Wool blanket').filter(stack => !stack.place);
    const [pack] = stacksNamed(host, 'Pack');
    assert.equal((await host.sdk.command('inventory.edit', { stack: loose.id, container: pack.id })).ok, true);
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12], Wool blanket x1]']);
    const loop = await host.sdk.command('inventory.edit', { stack: pack.id, container: stacksNamed(host, 'Quiver')[0].id });
    assert.equal(loop.message, 'A container cannot go inside what it holds.');
    assert.equal((await host.sdk.command('inventory.edit', { stack: loose.id, container: '' })).ok, true);
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12]]', 'Wool blanket x1']);
    const [left] = stacksNamed(host, 'Wool blanket').filter(stack => stack.place);
    assert.match((await host.sdk.command('inventory.consume', { stack: left.id, qty: 1 })).message, /was left at Stray Oar; pick it up first/);
    await same(t, host, 'edited');
});

test('a worn bag with things in it shows them under Carried and itself under Equipment', async t => {
    const host = await camp(t);
    const out = await host.sdk.command('inventory.bag', { owner: 'party', stack: stacksNamed(host, 'Pack')[0].id });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(shape(host).carried, ['Pack[Quiver[Arrows x12]]', 'Wool blanket x1']);
    assert.deepEqual(bag(host).equipment[0].items.map(item => item.name), ['Pack']);
    await same(t, host, 'worn');
});

const blankets = host => stacksNamed(host, 'Wool blanket').map(stack => `${stack.qty} ${stack.place ?? 'carried'}`).sort();

test('deleting the reply that put things down leaves a later pick-up off: nothing is gained twice', async t => {
    const host = await camp(t);
    await host.send('Back.', reply('Fetched.', ['~ place Stray Oar', '+ item Wool blanket | qty: 1 | from: the Stray Oar']));
    assert.deepEqual(blankets(host), ['1 Stray Oar', '2 carried']);
    await host.st.deleteMessage(indexOf(host, 'Camp.'));
    await same(t, host, 'put-down deleted');
    assert.deepEqual(blankets(host), ['3 carried']);
});

test('deleting the reply that gave the things leaves the later put-down off: nothing lies at the place', async t => {
    const host = await camp(t);
    await host.st.deleteMessage(indexOf(host, 'Kit.\n'));
    await same(t, host, 'grant deleted');
    assert.deepEqual([blankets(host), shape(host).left], [[], []]);
});

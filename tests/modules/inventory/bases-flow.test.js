// "My base" through the real pipeline: the Save that marks a base, then a swipe, a swipe back, a Re-read, a middle delete, a rewind, a rebuild and a reload
// all leave the chat with the bases a rebuild and a reload give.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, same, indexOf } from './bag-flow.helpers.js';

const basesOf = host => host.head().domains.inventory.bases ?? null;
const SAVE = { bases: [{ place: 'Hollin Mill', on: true }, { place: 'Cistern-Steps Close', on: true }] };

async function kit(t) {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Rope x3', '- item Rope | qty: 2 | left at: Hollin Mill']));
    return host;
}

async function agree(t, host, label) {
    const live = JSON.stringify(basesOf(host));
    await same(t, host, label);
    host.store.rebuild();
    assert.equal(JSON.stringify(basesOf(host)), live, `${label}: a rebuild gives the bases`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(JSON.stringify(cold.head().domains.inventory.bases ?? null), live, `${label}: a reload gives the bases`);
    return live;
}

test('a Save marks bases and they show in the Edit window\'s model; a later message keeps them', async t => {
    const host = await kit(t);
    const result = await host.sdk.command('inventory.bagEdit', SAVE);
    assert.equal(result.ok, true, result.message);
    assert.deepEqual(basesOf(host), ['Hollin Mill', 'Cistern-Steps Close']);
    assert.deepEqual(host.sdk.query('inventory.bagEdit', {}).bases, ['Hollin Mill', 'Cistern-Steps Close']);
    await host.send('Later.', reply('Later.', ['+ coin 1']));
    await agree(t, host, 'a later message');
});

test('with no base, the Edit window\'s model has no bases at all', async t => {
    const host = await kit(t);
    assert.equal('bases' in host.sdk.query('inventory.bagEdit', {}), false);
    assert.equal(basesOf(host), null);
});

test('swipe, swipe back, Re-read, a later reply deleted and rewind keep the bases equal to a rebuild and a reload', async t => {
    const host = await kit(t);
    assert.equal((await host.sdk.command('inventory.bagEdit', SAVE)).ok, true);
    const made = await agree(t, host, 'made');
    const last = host.ctx.chat.length - 1;
    await host.swipe(reply('Other.', ['+ item Rope x3']));
    assert.equal(basesOf(host), null, 'the Save went with the reply it was made on');
    await agree(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    assert.equal(await agree(t, host, 'swiped back'), made);
    assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
    await agree(t, host, 're-read');
    await host.send('Walk.', reply('Walked.', ['+ coin 1']));
    await host.st.deleteMessage(indexOf(host, 'Walked.'));
    await agree(t, host, 'a later reply deleted');
    const entry = host.sdk.receipts().at(-1);
    await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
    await agree(t, host, 'rewound');
    assert.equal(basesOf(host), null);
});

test('a middle delete: the Save made on a later reply stays when an earlier reply is deleted', async t => {
    const host = await kit(t);
    await host.send('Walk.', reply('Walked.', ['+ coin 1']));
    assert.equal((await host.sdk.command('inventory.bagEdit', SAVE)).ok, true);
    await host.send('Rest.', reply('Rested.', ['+ coin 1']));
    await host.st.deleteMessage(indexOf(host, 'Packed.'));
    assert.deepEqual(basesOf(host), ['Hollin Mill', 'Cistern-Steps Close'], 'the Save belongs to the reply it was made on, not to the one deleted');
    await agree(t, host, 'an earlier reply deleted');
});

test('a Save that no longer finds the bases it read is left off: A marks, B swaps, A\'s reply is deleted', async t => {
    const host = await kit(t);
    assert.equal((await host.sdk.command('inventory.bagEdit', { bases: [{ place: 'Hollin Mill', on: true }] })).ok, true);
    await host.send('Walk.', reply('Walked.', ['+ coin 1']));
    assert.equal((await host.sdk.command('inventory.bagEdit', { bases: [{ place: 'Hollin Mill', on: false }, { place: 'Gull Steps', on: true }] })).ok, true);
    assert.deepEqual(basesOf(host), ['Gull Steps']);
    await agree(t, host, 'both Saves');
    await host.st.deleteMessage(indexOf(host, 'Packed.'));
    assert.equal(basesOf(host), null, 'B read a base that is gone: the whole of B is left off');
    await agree(t, host, 'A gone, B left off');
});

test('Remove all: what lies at a place goes by one table delete, and a later message, Re-read and a reload agree with it', async t => {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Rope x3', '+ item Lamp', '- item Rope | qty: 2 | left at: Hollin Mill', '- item Lamp | left at: Hollin Mill', '+ item Tarp', '- item Tarp | left at: Gull Steps']));
    assert.equal((await host.sdk.command('inventory.bagEdit', { bases: [{ place: 'Gull Steps', on: true }] })).ok, true);
    const stacks = host.sdk.query('inventory.bagEdit', {}).items.filter(item => item.place === 'Hollin Mill').map(item => item.stack);
    assert.equal(stacks.length, 2);
    const result = await host.sdk.command('inventory.bagEdit', { table: { delete: stacks } });
    assert.equal(result.ok, true, result.message);
    const left = () => host.sdk.query('inventory.bagEdit', {}).items.filter(item => item.place !== null).map(item => `${item.place}: ${item.name}`);
    assert.deepEqual(left(), ['Gull Steps: Tarp'], 'the base keeps its things, the other place is empty');
    assert.deepEqual(basesOf(host), ['Gull Steps']);
    const done = await agree(t, host, 'removed');
    await host.send('On.', reply('On.', ['+ coin 1']));
    assert.equal(await agree(t, host, 'a later message'), done);
    assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
    await agree(t, host, 're-read');
});

test('Remove all takes a container left at the place with what is in it, in the one Save', async t => {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Pack', '+ item Rope x3', '+ item Rope | qty: 3 | in: Pack', '~ item Pack | left at: Hollin Mill']));
    const stacks = host.sdk.query('inventory.bagEdit', {}).items.filter(item => item.place === 'Hollin Mill').map(item => item.stack);
    assert.ok(stacks.length >= 2, 'the pack and what is in it');
    const result = await host.sdk.command('inventory.bagEdit', { table: { delete: stacks } });
    assert.equal(result.ok, true, result.message);
    assert.deepEqual(host.sdk.query('inventory.bagEdit', {}).items.filter(item => item.place !== null), []);
    await agree(t, host, 'a container removed with its contents');
});

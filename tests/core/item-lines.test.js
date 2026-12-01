// Item lines through the host: a description from the line or a pack, the reader's Edit of it, a slightly wrong line understood or listed
// as not used with its reason, and the same state and the same not-used list after a Re-read and a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { notUsedOf } from '../../core/turn/not-used.js';
import { validatePack } from '../../packs/validate.js';
import { pack } from '../packs/helpers/fixtures.js';

const reply = (...lines) => `A find.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const rows = host => host.sdk.query('inventory.items');
const named = (host, name) => rows(host).find(row => row.name === name);
const brief = host => rows(host).map(row => `${row.name} ×${row.qty}: ${row.desc}`).sort();
const tail = host => host.st.promptLog.filter(entry => entry.key === 'story_suite_static' && entry.value).at(-1)?.value ?? '';

async function fresh(t, options) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost(options);
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    return host;
}

test('the first description stands: a later line fills an empty one and never writes over a stored one', async t => {
    const host = await fresh(t);
    await host.send('Look.', reply('+ item Hemp Rope | desc: ten metres, tarred', '+ item Lamp'));
    assert.deepEqual([named(host, 'Hemp Rope').desc, named(host, 'Lamp').desc], ['ten metres, tarred', '']);
    await host.send('More.', reply('+ item Hemp Rope | desc: something else', '~ item Lamp | desc: a dented brass lamp'));
    assert.deepEqual([named(host, 'Hemp Rope').desc, named(host, 'Lamp').desc], ['ten metres, tarred', 'a dented brass lamp']);
    assert.match(tail(host), /An item line may end with "\| desc:/);
});

test('the reader\'s Edit sets and clears the description, and a long one is cut to 120 characters', async t => {
    const host = await fresh(t);
    await host.send('Look.', reply('+ item Lamp | desc: brass'));
    const stack = named(host, 'Lamp').stack;
    const set = await host.sdk.command('inventory.edit', { stack, desc: 'x'.repeat(200) });
    assert.equal(set.ok, true, set.message);
    assert.equal(named(host, 'Lamp').desc.length, 120);
    await host.sdk.command('inventory.edit', { stack, desc: '' });
    assert.equal(named(host, 'Lamp').desc, '');
});

test('a pack item\'s desc reaches the Bag row, over the line\'s; a desc over 120 characters fails the pack check', async t => {
    const world = desc => pack({ content: { items: [{ name: 'Moon Lantern', desc }] } });
    assert.equal(validatePack(world('y'.repeat(121))).ok, false);
    const raw = world('A lantern that burns cold.');
    const built = validatePack(raw);
    assert.equal(built.ok, true, JSON.stringify(built.errors));
    const host = await fresh(t, { settings: { packs: [{ id: built.pack.id, version: built.pack.version, enabled: true, kind: raw.kind, source: 'file', origin: 'test', pack: raw }], selected: { [raw.kind]: raw.id } } });
    await host.send('Look.', reply('+ item Moon Lantern | desc: from the line'));
    assert.equal(named(host, 'Moon Lantern').desc, 'A lantern that burns cold.');
});

test('slightly wrong item lines are understood; the rest are listed as not used, the same after a Re-read and a reload', async t => {
    const host = await fresh(t);
    await host.send('Look.', reply('+ item Rope x3 | desc: hemp', '+ item 2 x Torch', '+ item Candle | x4', '+ item Nail, qty: 5', '+ item Flint | qty: a few', '+ item Cord note: red', 'item Bell'));
    const index = host.ctx.chat.length - 1;
    assert.deepEqual(brief(host), ['Candle ×4: ', 'Nail ×5: ', 'Rope ×3: hemp', 'Torch ×2: ']);
    const unused = () => notUsedOf(host.turn.problems(), index);
    const reasons = unused().map(row => `${row.line} / ${row.reason}`);
    assert.equal(reasons.length, 3, JSON.stringify(reasons));
    assert.match(reasons.join('\n'), /^item Bell \/ it is not a change line/m);
    assert.match(reasons.join('\n'), /\+ item Flint \| qty: a few \/ .*the quantity "a few" is not a number/);
    assert.match(reasons.join('\n'), /\+ item Cord note: red \/ .*"note:" needs a \| before it/);
    const state = JSON.stringify(host.head().domains.inventory);
    for (let n = 0; n < 2; n += 1) {
        const read = await host.turn.reread(index);
        assert.notEqual(read?.ok, false, read?.message);
        assert.deepEqual(brief(host), ['Candle ×4: ', 'Nail ×5: ', 'Rope ×3: hemp', 'Torch ×2: ']);
        assert.equal(unused().length, 3, 'a Re-read lists each line once');
    }
    assert.equal(JSON.stringify(host.head().domains.inventory), state);
    const loaded = await createHost({ st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
    t.after(() => loaded.close());
    assert.equal(JSON.stringify(loaded.head().domains.inventory), state);
});

test('an item already carried under a name like "Scope x4" keeps that name', async t => {
    const host = await fresh(t);
    const added = await host.sdk.command('inventory.add', { name: 'Scope x4', qty: 2 });
    assert.equal(added.ok, true, added.message);
    await host.send('Drop.', reply('- item Scope x4 | qty: 1'));
    assert.equal(named(host, 'Scope x4').qty, 1);
});

test('after an earlier message is deleted, the moved reply keeps its not-used lines, and a Re-read lists them once', async t => {
    const host = await fresh(t);
    await host.send('One.', 'Nothing.');
    await host.send('Look.', reply('+ item Flint | qty: a few'));
    const was = host.ctx.chat.length - 1;
    await host.st.deleteMessage(was - 2);
    const index = host.ctx.chat.length - 1;
    assert.notEqual(index, was);
    const lines = () => notUsedOf(host.turn.problems(), index).map(row => row.line);
    assert.deepEqual(lines(), ['+ item Flint | qty: a few']);
    const read = await host.turn.reread(index);
    assert.notEqual(read?.ok, false, read?.message);
    assert.deepEqual(lines(), ['+ item Flint | qty: a few']);
});

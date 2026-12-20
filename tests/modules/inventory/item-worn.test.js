// "~ item X | equipped: none" takes a worn thing off and "| equipped: <word>" (or a bare "| equipped") puts a held one on: yours before a companion's, one
// piece a line, `in:` and `note:` on the same line still work, `in` and `on` cleared; a reply without the mark reads the word as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stackNamedWorn } from '../../../modules/inventory/story-parts/item-worn-pick.js';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
async function start(t, lines) {
    const host = await fresh(t);
    await host.send('Go.', reply('Kit.', ['~ place Tollhouse | kind: house', ...lines]));
    return host;
}
const stackOf = stacksNamed;

test('puts a held thing on, by a word or bare', async t => {
    const host = await start(t, ['+ item Frieze cloak', '+ item Wool cap']);
    await host.send('Dress.', reply('You dress.', ['~ item Frieze cloak | equipped: cloak', '~ item Wool cap | equipped']));
    assert.equal(stackOf(host, 'Frieze cloak')[0].equipped, 'cloak');
    assert.notEqual(stackOf(host, 'Wool cap')[0].equipped, null, 'a bare "| equipped" puts it on');
    assert.equal(stackOf(host, 'Wool cap')[0].note, '', 'and is no note');
});

test('takes a worn thing off; with in: and note: on the same line; and it stays off', async t => {
    const host = await start(t, ['+ item Satchel | kind: bag', '+ item Frieze cloak | equipped: cloak']);
    await host.send('Undress.', reply('You fold it.', ['~ item Frieze cloak | equipped: none | in: Satchel | note: folded']));
    const [cloak] = stackOf(host, 'Frieze cloak');
    assert.equal(cloak.equipped, null);
    assert.equal(cloak.note, 'folded');
    assert.equal(cloak.in, stackOf(host, 'Satchel')[0].id);
});

test('clears the cart it lay on when put on, and when taken off', async t => {
    const host = await start(t, ['+ mount Handcart | kind: cart | where: led by you', '+ item Frieze cloak | on: Handcart']);
    assert.ok(stackOf(host, 'Frieze cloak')[0].on, 'loaded on the cart');
    await host.send('Wear.', reply('You wear it.', ['~ item Frieze cloak | equipped: cloak']));
    assert.equal(stackOf(host, 'Frieze cloak')[0].on, undefined);
    await host.send('Off.', reply('You take it off.', ['~ item Frieze cloak | equipped: none']));
    assert.equal(stackOf(host, 'Frieze cloak')[0].on, undefined, 'it does not jump back to the cart');
    assert.equal(stackOf(host, 'Frieze cloak')[0].equipped, null);
});

test('a refused in: leaves it worn; an unmarked reply still refuses the word', async t => {
    const host = await start(t, ['+ item Frieze cloak | equipped: cloak']);
    await host.send('Off.', reply('No pack.', ['~ item Frieze cloak | equipped: none | in: Nonesuch']));
    assert.equal(stackOf(host, 'Frieze cloak')[0].equipped, 'cloak', 'the whole line was refused');
    const record = host.ctx.chat.at(-1).extra.storySuite;
    assert.ok(record.rules.includes('wornLine'));
    // (a reply with no mark: dropped from its record, as an older one is)
    record.rules = record.rules.filter(rule => rule !== 'wornLine');
    await host.turn.reread(host.ctx.chat.length - 1);
    assert.match(notUsed(host).join('\n'), /Nonesuch|not understood|no /i);
});

test('a word that says what is so already changes nothing, and the rest of the line still counts; alone it is not used', async t => {
    const host = await start(t, ['+ item Frieze cloak | equipped: cloak', '+ item Bread | qty: 4']);
    await host.send('Walk.', reply('It tears.', ['~ item Frieze cloak | equipped: cloak | note: torn at the hem', '~ item Bread | equipped: none | qty: 2']));
    assert.deepEqual([stackOf(host, 'Frieze cloak')[0].equipped, stackOf(host, 'Frieze cloak')[0].note, stackOf(host, 'Bread')[0].qty], ['cloak', 'torn at the hem', 2]);
    await host.send('On.', reply('On.', ['~ item Frieze cloak | equipped: cloak']));
    assert.match(notUsed(host).join('\n'), /Frieze cloak is already equipped/);
});

test('an unmarked reply reads the word as before: the line changes nothing and is not used', async t => {
    const host = await start(t, ['+ item Frieze cloak | equipped: cloak']);
    await host.send('Off.', reply('Folded.', ['~ item Frieze cloak | equipped: none']));
    assert.equal(stackOf(host, 'Frieze cloak')[0].equipped, null, 'a marked reply takes it off');
    const record = host.ctx.chat.at(-1).extra.storySuite;
    record.rules = record.rules.filter(rule => rule !== 'wornLine');
    await host.turn.reread(host.ctx.chat.length - 1);
    assert.equal(stackOf(host, 'Frieze cloak')[0].equipped, 'cloak', 'the older reading leaves it worn');
    assert.equal(notUsed(host).length, 1);
});

test('yours is taken off or put on before a companion\'s, one piece a line', () => {
    const inv = { defs: { d: { id: 'd', name: 'Cloak' } }, stacks: {
        a: { id: 'a', def: 'd', owner: 'npc_ys', equipped: 'worn', qty: 1 }, b: { id: 'b', def: 'd', owner: 'party', equipped: 'worn', qty: 1 },
        c: { id: 'c', def: 'd', owner: 'npc_ys', equipped: null, qty: 1 }, e: { id: 'e', def: 'd', owner: 'party', equipped: null, qty: 1 },
    } };
    const ctx = { query: () => [{ id: 'npc_ys' }], read: () => ({}), fail: (code, text) => { throw new Error(`${code} ${text}`); } };
    assert.equal(stackNamedWorn(ctx, inv, inv.defs.d, true).id, 'b');
    assert.equal(stackNamedWorn(ctx, inv, inv.defs.d, false).id, 'e');
    delete inv.stacks.b;
    assert.equal(stackNamedWorn(ctx, inv, inv.defs.d, true).id, 'a', 'a companion\'s when none of yours is worn');
});

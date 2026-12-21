// A weighted gain given away on the same line (rule mark `itemWeight`; made-up people and things): `+ item Bathtub | weight: 40 | to: Sai` is held to
// the limit of whoever keeps it, so your own carry check counts only what stays with you (a weapon's second piece, a gift to no one NPC State holds).
// An older reply (no mark) checks your limit for the whole gain first, as it did; a rebuild and a reload agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, stacksNamed, kept, writePeople, same } from './bag-flow.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const OFF = { features: { 'story-block.rpg': true, 'story-block.encumbrance': false } };
const ON = { features: { 'story-block.rpg': true } };
const summaries = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
const refused = host => host.turn.problems().filter(row => /cannot carry/.test(row.reason ?? ''));
const yours = host => host.sdk.query('inventory.loads').find(row => row.owner === 'party');
const ownersOf = (host, name) => stacksNamed(host, name).map(stack => stack.owner);

async function open(t, settings, { old = false } = {}) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [], settings });
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    await writePeople(host, [SAI]);
    if (old) {
        const { setRuleMarks } = host.store;
        host.store.setRuleMarks = (index, names) => {
            if (names.includes('itemWeight')) names.splice(names.indexOf('itemWeight'), 1);
            return setRuleMarks(index, names);
        };
    }
    return host;
}

test('with Encumbered off, a heavy new thing given to a companion with you is theirs, not refused by your limit', async t => {
    const host = await open(t, OFF);
    await host.send('Gift.', reply('You buy Sai a bathtub.', ['+ item Bathtub | weight: 40 | to: Sai']));
    assert.deepEqual(refused(host), []);
    assert.deepEqual(ownersOf(host, 'Bathtub'), [SAI.id]);
    assert.match(summaries(host), /Sai carries the Bathtub\./);
    assert.deepEqual([yours(host).load, yours(host).encumbered], [0, false]);
    await same(t, host, 'gift, Encumbered off');
});

test('with Encumbered on, the gift does not mark you encumbered', async t => {
    const host = await open(t, ON);
    await host.send('Gift.', reply('You buy Sai a bathtub.', ['+ item Bathtub | weight: 40 | to: Sai']));
    assert.deepEqual(ownersOf(host, 'Bathtub'), [SAI.id]);
    assert.doesNotMatch(summaries(host), /past what you can carry/);
    assert.equal(yours(host).encumbered, false);
    await same(t, host, 'gift, Encumbered on');
});

test('two heavy swords for Sai: one is their keepsake, the one that stays with you is held to your limit', async t => {
    const host = await open(t, OFF);
    await host.send('Swords.', reply('Two swords.', ['+ item Iron greatsword | qty: 2 | weight: 20 | to: Sai']));
    assert.deepEqual(refused(host), [], 'one of 20 fits your 30; both (40) would not');
    assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Iron greatsword']);
    assert.deepEqual([stacksNamed(host, 'Iron greatsword').length, yours(host).load], [1, 20]);
    await host.send('More.', reply('Two more.', ['+ item Steel sword | qty: 2 | weight: 15 | to: Sai']));
    assert.equal(refused(host).length, 1, 'the sword that would stay (20 + 15) is past your limit: refused');
    assert.equal(stacksNamed(host, 'Steel sword').length, 0);
    await same(t, host, 'swords');
});

test('a gift to someone NPC State does not hold stays with you, and your limit holds it as before', async t => {
    const host = await open(t, OFF);
    await host.send('Gift.', reply('A tub for Nobody.', ['+ item Bathtub | weight: 40 | to: Nobody']));
    assert.equal(refused(host).length, 1);
    assert.equal(stacksNamed(host, 'Bathtub').length, 0);
});

test('an older reply (no mark) checks your limit for the whole gain first, as before; a reply with the mark gives it', async t => {
    const lines = ['+ item Stone | qty: 30', '+ item Wool cloak | to: Sai'];
    const old = await open(t, OFF, { old: true });
    await old.send('Load.', reply('Stones, then a cloak for Sai.', lines));
    assert.equal(refused(old).length, 1, 'the cloak was past your 30 before it went to Sai: refused, as it was');
    assert.equal(stacksNamed(old, 'Wool cloak').length, 0);
    await same(t, old, 'older reply');
    const host = await open(t, OFF);
    await host.send('Load.', reply('Stones, then a cloak for Sai.', lines));
    assert.deepEqual([refused(host).length, ownersOf(host, 'Wool cloak')], [0, [SAI.id]]);
    await same(t, host, 'new reply');
});

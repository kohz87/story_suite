// The first reply with an empty bag asks for the opening's things (once per chat, again on a swipe of that reply); a keepsake the same companion also holds as an item is told once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { TAIL_KEY } from '../../../core/turn.js';
import { inventoryTail, FIRST_BAG } from '../../../modules/inventory/prompt-parts/tail.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: '' };
const ASK = 'Carried: nothing listed yet. Write + item for each thing the opening says {{user}} has, with | equipped for what is worn.';
const empty = { domains: { inventory: { defs: {}, stacks: {}, wallets: {} } } };
const one = (name, fields = {}) => ({ domains: { inventory: {
    defs: { d: { id: 'd', name, kind: fields.kind ?? 'goods' } },
    stacks: { s: { id: 's', def: 'd', qty: 1, owner: fields.owner ?? 'party', equipped: fields.equipped ?? null, note: '' } }, wallets: {},
}, people: { order: ['npc_ys'], npcs: { npc_ys: { name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'her own' }] } } } } });
const tailOf = (state, more) => inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, ...more }).lines;

test('the first reply with nothing at all asks for the opening\'s things; later ones and a bag with something do not', () => {
    assert.equal(tailOf(empty, { first: true })[0], ASK);
    assert.equal(`Carried: ${FIRST_BAG}`, ASK);
    assert.equal(tailOf(empty, { first: false })[0], 'Carried: nothing');
    assert.equal(tailOf(empty)[0], 'Carried: nothing');
    assert.doesNotMatch(tailOf(one('Rope'), { first: true }).join('\n'), /nothing listed/);
    assert.doesNotMatch(tailOf(one('Cloak', { kind: 'equipment', equipped: 'body' }), { first: true }).join('\n'), /nothing listed/, 'a worn thing is a bag with something');
});

test('a keepsake the companion also holds as an item is told once, as the item', () => {
    const loads = [{ owner: 'party', name: 'Rav', load: 1, limit: 30 }, { owner: 'npc_ys', name: 'Ys', load: 1, limit: 30 }];
    const both = tailOf(one('Herb satchel', { owner: 'npc_ys' }), { loads }).filter(line => /Herb satchel/.test(line));
    assert.deepEqual(both, ['Ys (1 of 30): Herb satchel']);
    const only = tailOf(one('Rope', { owner: 'npc_ys' }), { loads }).filter(line => /Herb satchel/.test(line));
    assert.deepEqual(only, ['Ys (1 of 30): Herb satchel [their own], Rope'], 'a keepsake with no item stays as it was');
});

const sentTail = host => host.st.promptLog.filter(entry => entry.key === TAIL_KEY && entry.value).at(-1)?.value ?? '';

test('the first reply of a chat asks, its swipe asks again, the second reply does not', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', 'The opening goes on.');
    assert.match(sentTail(host), /Carried( \(.*\))?: nothing listed yet\. Write \+ item/);
    await host.swipe('Told again.');
    assert.match(sentTail(host), /Carried( \(.*\))?: nothing listed yet\. Write \+ item/, 'a swipe of the first reply');
    await host.send('On.', 'Then.');
    assert.doesNotMatch(sentTail(host), /nothing listed yet/);
    assert.match(sentTail(host), /Carried( \(.*\))?: nothing\n/);
});

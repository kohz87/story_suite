// The signature gear's review cases: a later join under another name of the same cast entry, slot words read as the inventory reads them, and a name the inventory would refuse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reply, slice, withAstra } from './helpers/host.js';

const ARSVEIL = readFileSync(new URL('../../packs/arsveil/pack.json', import.meta.url), 'utf8');
const join = name => `+ companion ${name} | level: 3 | strengths: tree-leaping pounce`;
const stacks = host => Object.values(host.head().domains.inventory?.stacks ?? {});
const member = (host, name) => Object.values(slice(host).members).find(one => one.name === name);
const places = (host, name) => Object.fromEntries(stacks(host).filter(stack => stack.owner === member(host, name)?.id).map(stack => [stack.def.split('/').at(-1), stack.equipped]));
const joins = host => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === 'capture.companion');
// Arsveil with some of its items changed: `changes` by slug.
const changed = changes => {
    const pack = JSON.parse(ARSVEIL);
    for (const item of pack.content.items) Object.assign(item, changes[item.slug] ?? {});
    return JSON.stringify(pack);
};

async function play(t, pack = ARSVEIL) {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra({ 'story-block.gear': true });
    t.after(() => host.close());
    assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    await host.packs.packs.setEnabled(JSON.parse(pack).id, true);
    await host.send('Hello.', 'The road.');
    return host;
}
function sound(host) {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
}

test('a later join under an alias of the same cast entry gives no second set, on Re-read of either join too', async t => {
    const host = await play(t);
    await host.send('Come.', reply('Nasai joins.', [join('Nasai')]));
    const first = host.ctx.chat.length - 1;
    assert.equal(member(host, 'Nasai').signature, 'arsveil/nasai');
    // (a chat opened again keeps what the party member was given)
    await host.st.loadChat(host.ctx.chat);
    assert.equal(member(host, 'Nasai').signature, 'arsveil/nasai');
    await host.send('Again.', reply('Half-Coin joins.', [join('Half-Coin')]));
    const second = host.ctx.chat.length - 1;
    assert.equal(stacks(host).length, 4);
    assert.equal(joins(host).at(-1).summary, 'Half-Coin joins the party.');
    assert.deepEqual(host.store.problems(), []);
    for (const index of [first, second]) {
        assert.equal((await host.sdk.reread(index)).ok, true);
        assert.equal(stacks(host).length, 4, `after a Re-read of ${index}`);
        assert.equal(Object.keys(places(host, 'Nasai')).length, 4, 'still the first join\'s');
    }
    sound(host);
});

test('both names in one reply give one set', async t => {
    const host = await play(t);
    await host.send('Come.', reply('She joins.', [join('Half-Coin'), join('Nasai')]));
    assert.equal(stacks(host).length, 4);
    sound(host);
});

test('slot words read as the inventory reads them: "off hand" is the off-hand slot', async t => {
    const host = await play(t, changed({ 'second-heavy-hatchet': { slot: 'off hand' } }));
    await host.send('Come.', reply('Nasai joins.', [join('Nasai')]));
    assert.equal(places(host, 'Nasai')['second-heavy-hatchet'], 'off-hand');
    assert.deepEqual(host.store.problems(), []);
    sound(host);
});

test('two pieces that both say accessory-1 take the two accessory places', async t => {
    const host = await play(t, changed({ 'knee-elbow-pads': { slot: 'accessory-1' }, 'fingerless-gloves': { slot: 'accessory-1' } }));
    await host.send('Come.', reply('Annet joins.', [join('Annet')]));
    const worn = Object.values(places(host, 'Annet'));
    assert.deepEqual(worn.filter(place => place?.startsWith('accessory')).sort(), ['accessory-1', 'accessory-2'], JSON.stringify(places(host, 'Annet')));
    assert.deepEqual(host.store.problems(), []);
    sound(host);
});

test('a name the inventory would refuse is a Problems note, and the join and the other pieces stand', async t => {
    for (const name of ['​', ' ​‍ ']) {
        const host = await play(t, changed({ 'foot-wraps': { name } }));
        await host.send('Come.', reply('Nasai joins.', [join('Nasai')]));
        assert.ok(member(host, 'Nasai'), 'the join stands');
        assert.equal(stacks(host).length, 3);
        assert.match(host.turn.problems().map(item => item.message).join(' '), /has no name the inventory can take, so it was not given/);
        sound(host);
    }
});

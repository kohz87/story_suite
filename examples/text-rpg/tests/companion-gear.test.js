// A companion's first join gives them their world pack entry's signature gear (rule mark `companionGear`): given and worn, never twice, never refusing the join, replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readRecord } from '../../../core/persist.js';
import { slotWordOf } from '../../../modules/inventory/gear.js';
import { applyCompanion } from '../src/module-parts/kinds/roster.js';
import { fakeCtx, line, run, sliceOf } from './helpers/fake-ctx.js';
import { reply, slice, withAstra } from './helpers/host.js';

const ARSVEIL = readFileSync(new URL('../../packs/arsveil/pack.json', import.meta.url), 'utf8');
const NASAI = ['Oversized Mercenary Brigandine', 'Oversized Heavy Hatchet', 'Second Heavy Hatchet', 'Fighting Foot Wraps'];
const JOINED = 'Nasai joins the party, wearing Oversized Mercenary Brigandine, Oversized Heavy Hatchet, Second Heavy Hatchet and Fighting Foot Wraps.';
const join = (name = 'Nasai') => `+ companion ${name} | level: 3 | strengths: tree-leaping pounce`;
const nasai = host => Object.values(slice(host).members).find(member => member.name === 'Nasai');
const stacks = host => Object.values(host.head().domains.inventory?.stacks ?? {});
const worn = host => stacks(host).filter(stack => stack.owner === nasai(host)?.id).map(stack => [host.head().domains.inventory.defs[stack.def].name, stack.equipped, stack.qty]).sort();
const FULL = [['Fighting Foot Wraps', 'feet', 1], ['Oversized Heavy Hatchet', 'weapon', 1], ['Oversized Mercenary Brigandine', 'body', 1], ['Second Heavy Hatchet', 'off-hand', 1]];
const joins = host => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === 'capture.companion');

async function play(t, { features = { 'story-block.gear': true }, pack = ARSVEIL } = {}) {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra(features);
    t.after(() => host.close());
    if (pack) {
        assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
        await host.packs.packs.setEnabled(JSON.parse(pack).id, true);
    }
    await host.send('Hello.', 'The road.');
    return host;
}
function sound(host) {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
}

test('a first join gives the signature pieces, worn, not bound, and the receipt says so; by an alias too', async t => {
    const host = await play(t);
    await host.send('Come.', reply('Nasai joins.', [join()]));
    assert.deepEqual(worn(host), FULL);
    assert.equal(stacks(host).some(stack => stack.bound !== undefined), false);
    assert.equal(joins(host)[0].summary, JOINED);
    assert.deepEqual(joins(host)[0].data.gear, { owner: nasai(host).id, items: NASAI });
    assert.equal(host.sdk.query('gear.view', { owner: nasai(host).id }).slots.weapon.name, 'Oversized Heavy Hatchet');
    assert.deepEqual(host.store.problems(), []);
    sound(host);
    const other = await play(t);
    await other.send('Come.', reply('She joins.', [join('Half-Coin')]));
    assert.equal(stacks(other).length, NASAI.length);
});

test('the stats and rarity given are the pack\'s own, and every piece is worn, for each geared companion', async t => {
    const content = JSON.parse(ARSVEIL).content;
    const geared = content.cast.filter(person => person.gear);
    // (a party holds six, so the geared are played in two chats)
    for (const group of [geared.slice(0, 5), geared.slice(5)]) {
        const host = await play(t);
        for (const person of group) await host.send('Come.', reply('One joins.', [join(person.name)]));
        const { defs } = host.head().domains.inventory;
        for (const person of group) {
            const member = Object.values(slice(host).members).find(one => one.name === person.name);
            const mine = stacks(host).filter(stack => stack.owner === member.id);
            assert.equal(mine.filter(stack => stack.equipped).length, person.gear.length, `${person.id}: all worn`);
            const rows = host.sdk.query('gear.view', { owner: member.id }).rows;
            for (const stack of mine) {
                const item = content.items.find(one => defs[stack.def].id.endsWith(`/${one.slug}`));
                assert.deepEqual([defs[stack.def].rarity, rows[stack.id].bonus], [item.rarity, Object.entries(item.stats).map(([stat, n]) => `+${n} ${stat}`).join(', ')], item.name);
            }
        }
        assert.deepEqual(host.store.problems(), []);
        sound(host);
    }
});

test('never twice: a later line, a fall and a rejoin, and a Re-read of each', async t => {
    const host = await play(t);
    await host.send('Come.', reply('Nasai joins.', [join()]));
    const first = host.ctx.chat.length - 1;
    const ids = stacks(host).map(stack => stack.id).sort();
    assert.equal((await host.sdk.reread(first)).ok, true);
    assert.deepEqual(stacks(host).map(stack => stack.id).sort(), ids, 'a Re-read keeps the pieces and their ids');
    await host.send('Again.', reply('Still with you.', [join()]));
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    await host.send('Oh.', reply('She falls.', ['! fall Nasai | a bad step']));
    await host.send('Back.', reply('She is back.', [join()]));
    assert.equal(nasai(host).fallen, null);
    assert.deepEqual(worn(host), FULL);
    assert.deepEqual(joins(host).slice(1).map(receipt => [receipt.summary, 'gear' in receipt.data]), [['Nasai joins the party.', false], ['Nasai joins the party.', false]]);
    assert.equal((await host.sdk.reread(first)).ok, true);
    assert.deepEqual(worn(host), FULL);
    sound(host);
});

test('a swipe takes the pieces back with the join, and a swipe back restores them', async t => {
    const host = await play(t);
    await host.send('Come.', reply('Nasai joins.', [join()]));
    await host.swipe(reply('She stays behind.'));
    assert.deepEqual([nasai(host), stacks(host).length], [undefined, 0]);
    sound(host);
    await host.swipe(reply('She comes after all.', [join()]));
    assert.deepEqual(worn(host), FULL);
    sound(host);
});

test('a middle delete: an earlier reply\'s deletion keeps the pieces, the join\'s deletion takes them', async t => {
    const host = await play(t);
    const before = host.ctx.chat.length;
    await host.send('Wait.', reply('A bruise.', ['~ condition Astra | Sore']));
    await host.send('Come.', reply('Nasai joins.', [join()]));
    await host.send('Walk.', 'The road goes on.');
    await host.st.deleteMessage(before + 1);
    await host.st.deleteMessage(before);
    assert.deepEqual(worn(host), FULL);
    sound(host);
    const at = host.ctx.chat.findIndex(message => String(message.mes).includes('+ companion'));
    await host.st.deleteMessage(at);
    assert.deepEqual([nasai(host), stacks(host).length], [undefined, 0]);
    sound(host);
});

test('the pieces are ordinary: a story line takes one away and another can be handed over', async t => {
    const host = await play(t);
    await host.send('Come.', reply('Nasai joins.', [join()]));
    await host.send('Lose.', reply('The wraps are gone.', ['- item Fighting Foot Wraps']));
    assert.equal(stacks(host).length, NASAI.length - 1);
    const axe = stacks(host).find(stack => stack.def.endsWith('/second-heavy-hatchet'));
    const moved = await host.sdk.command('inventory.transfer', { stack: axe.id, to: 'party' }, { cause: 'ui' });
    assert.equal(moved.ok, true, moved.message);
    sound(host);
});

test('a reply without the mark gives nothing, on Re-read too', async t => {
    const host = await play(t);
    const { setRuleMarks } = host.store;
    host.store.setRuleMarks = () => { throw new Error('an older reply'); };
    await host.send('Come.', reply('Nasai joins.', [join()]));
    host.store.setRuleMarks = setRuleMarks;
    const index = host.ctx.chat.length - 1;
    assert.equal(readRecord(host.ctx.chat[index]).rules?.includes('companionGear') ?? false, false);
    assert.equal((await host.sdk.reread(index)).ok, true);
    assert.equal(stacks(host).length, 0);
    assert.deepEqual([joins(host)[0].summary, Object.keys(joins(host)[0].data).sort()], ['Nasai joins the party.', ['level', 'member', 'strengths']]);
});

test('gear off, no pack, or no cast entry: the join is as before, with no Problem', async t => {
    for (const [options, name] of [[{ features: {} }, 'Nasai'], [{ pack: null }, 'Nasai'], [{}, 'Torka']]) {
        const host = await play(t, options);
        await host.send('Come.', reply('One joins.', [join(name)]));
        assert.equal(joins(host)[0].summary, `${name} joins the party.`);
        assert.equal('gear' in joins(host)[0].data, false);
        assert.equal(stacks(host).length, 0);
        assert.deepEqual(host.store.problems(), []);
        sound(host);
    }
});

// The handler alone, with chosen query answers: `calls` records the commands it ran.
function joined({ cast = [], people = [], slots = {}, actors = true, defs = [], name = 'Ash' } = {}) {
    const calls = [], granted = [];
    const state = sliceOf();
    const answers = {
        'people.list': () => people, 'packs.content': () => cast, 'gear.view': () => ({ slots, bag: granted }), 'packs.itemDefs': ({ ids }) => defs.filter(def => ids.includes(def.id)),
        'party.actors': () => (actors ? Object.values(state.members).map(member => ({ id: member.id, name: member.name })) : null),
    };
    const call = (type, payload) => {
        calls.push([type, payload]);
        if (type !== 'inventory.grant') return { data: { place: payload.slot } };
        // (`fits` as the inventory's gear view answers it: the slot word it reads, only for equipment that has one)
        const fits = payload.def.kind === 'equipment' ? slotWordOf(payload.def.slot) : null;
        if (fits) granted.push({ stack: `it_${calls.length}`, fits });
        return { data: { stacks: [`it_${calls.length}`] } };
    };
    const done = run(applyCompanion, fakeCtx(state, { rules: ['companionGear'], call, query: (query, args) => answers[query]?.(args) ?? null }), line('companion', name, '', { level: '2' }));
    assert.equal(done.ok, true, done.message);
    return { ...done.result, calls };
}
const def = (id, slot, extra = {}) => ({ id, name: id, kind: 'equipment', slot, ...extra });
const entry = (name, gear, aliases = []) => ({ name, aliases, gear });

test('namesakes whose gear differs give nothing; an own name never borrows an alias\'s gear', () => {
    const defs = [def('a', 'weapon'), def('b', 'weapon')];
    assert.deepEqual(joined({ cast: [entry('Ash', ['a']), entry('Ash', ['b'])], defs }).calls, []);
    assert.deepEqual(joined({ cast: [entry('Vorn', ['a'], ['Ash'])], people: [{ id: 'npc_a', name: 'Ash' }], defs }).calls, []);
    assert.deepEqual(joined({ cast: [entry('Ash'), entry('Vorn', ['a'], ['Ash'])], defs }).calls, []);
    assert.equal(joined({ cast: [entry('Vorn', ['a'], ['Ash'])], defs }).calls.length, 2);
});

test('a taken slot leaves the piece carried, a piece not found goes to the Problems note, and neither refuses the join', () => {
    const defs = [def('a', 'weapon'), def('b', 'accessory'), def('c', 'accessory'), def('d', 'back')];
    const done = joined({ cast: [entry('Ash', ['a', 'b', 'c', 'd', 'gone'])], defs, slots: { weapon: { stack: 'it_old' }, 'accessory-1': { stack: 'it_ring' } } });
    assert.equal(done.summary, 'Ash joins the party, wearing b; carrying a, c and d.');
    assert.deepEqual(done.calls.filter(([type]) => type === 'item.equip').map(([, payload]) => payload.slot), ['accessory-2']);
    assert.equal(done.calls.some(([, payload]) => 'bound' in payload), false);
    for (const words of [/a is carried, not worn: its slot is taken/, /d is carried, not worn: it has no slot/, /gone\) could not be found/]) assert.match(done.problem, words);
});

test('a member the inventory does not list gets nothing, with a Problems note', () => {
    const done = joined({ cast: [entry('Ash', ['a'])], defs: [def('a', 'weapon')], actors: false });
    assert.deepEqual([done.summary, done.calls], ['Ash joins the party.', []]);
    assert.match(done.problem, /signature gear was not given/);
});

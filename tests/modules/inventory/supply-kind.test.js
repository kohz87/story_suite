// The supply kind: made by a story line under its rule mark, set by inventory.edit, and shown under its own Bag heading. (The per-item Edit
// window is gone, H26: the Bag is edited as text.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createHost } from '../../../testkit/index.js';
import { bagView } from '../../../ui/select/bag-groups.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { TAIL_KEY } from '../../../core/turn.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const RATIONS = '+ item Trail Rations | qty: 6 | kind: supply | note: 6 days of food';

async function start(t, gear = false) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost();
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    return host;
}
const defNamed = (host, name) => Object.values(host.head().domains.inventory.defs).find(def => def.name === name);
const stackNamed = (host, name) => host.sdk.query('inventory.items').find(item => item.name === name);
const bagOf = host => buildSelectors(() => null, null).bag((type, args) => { try { return host.sdk.query(type, args); } catch { return null; } });
const sentTail = host => host.st.promptLog.filter(entry => entry.key === TAIL_KEY && entry.value).at(-1)?.value ?? '';

for (const gear of [false, true]) {
    test(`gear ${gear ? 'on' : 'off'}: kind: supply (or supplies) makes a supply, never worn, weighing what a consumable does`, async t => {
        const host = await start(t, gear);
        await host.send('Pack.', reply('Packed.', [RATIONS, '+ item Boot Grease | kind: supplies', '+ item Odd Stone']));
        assert.deepEqual(['Trail Rations', 'Boot Grease', 'Odd Stone'].map(name => defNamed(host, name).kind), ['supply', 'supply', 'goods']);
        assert.equal(defNamed(host, 'Boot Grease').slot, null, 'a slot noun in the name gives a supply no slot');
        assert.equal(stackNamed(host, 'Trail Rations').qty, 6);
        if (gear) assert.equal(host.sdk.query('gear.view').rows[stackNamed(host, 'Trail Rations').stack].weight, 1);
        await host.send('Walk.', 'On.');
        assert.match(sentTail(host), /^Supplies: .*Trail Rations ×6 \(6 days of food\)/m);
        const before = JSON.stringify(host.head().domains.inventory);
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head().domains.inventory), before, 'replay');
    });

    test(`gear ${gear ? 'on' : 'off'}: a reply without the supplyKind mark keeps its old item on Re-read; a marked one stays a supply`, async t => {
        const host = await start(t, gear);
        const setter = host.store.setRuleMarks;
        host.store.setRuleMarks = () => { throw new Error('old reply'); };
        await host.send('Pack.', reply('Packed.', [RATIONS]));
        host.store.setRuleMarks = setter;
        const old = host.ctx.chat.length - 1;
        assert.equal(defNamed(host, 'Trail Rations').kind, 'goods');
        assert.equal((await host.turn.reread(old)).ok, true);
        assert.equal(defNamed(host, 'Trail Rations').kind, 'goods');
        await host.send('More.', reply('More.', ['+ item Lamp Wicks | kind: supply']));
        assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
        assert.deepEqual(['Trail Rations', 'Lamp Wicks'].map(name => defNamed(host, name).kind), ['goods', 'supply']);
    });

    test(`gear ${gear ? 'on' : 'off'}: the Bag lists supplies under their own heading, and inventory.edit sets Supply on a story item and takes it off`, async t => {
        installFakeDom();
        const host = await start(t, gear);
        await host.send('Pack.', reply('Packed.', [RATIONS, '+ item Brass Key']));
        const bag = bagOf(host);
        const kinds = bagView(host.sdk.query('inventory.bagGroups', {})).carried.groups.filter(group => group.type === 'path');
        assert.deepEqual(kinds.filter(group => group.title === 'Supplies').flatMap(group => group.rows.map(row => row.name)), ['Trail Rations']);

        const key = bag.items.find(item => item.name === 'Brass Key');
        const out = await host.sdk.command('inventory.edit', { stack: key.stack, kind: 'supply' });
        assert.equal(out.ok, true, out.message);
        assert.equal(defNamed(host, 'Brass Key').kind, 'supply');

        const now = bagOf(host).items.find(item => item.name === 'Brass Key');
        assert.equal(now.kind, 'supply');
        host.store.rebuild();
        assert.equal(defNamed(host, 'Brass Key').kind, 'supply', 'replay');
        for (const kind of ['consumable', 'material', 'quest']) {
            const refused = await host.sdk.command('inventory.edit', { stack: now.stack, kind });
            assert.equal(refused.ok, false, `a story item cannot leave Supply as ${kind}`);
        }
        assert.equal(defNamed(host, 'Brass Key').kind, 'supply');
        const back = await host.sdk.command('inventory.edit', { stack: now.stack, kind: 'goods' });
        assert.equal(back.ok, true, back.message);
        assert.equal(defNamed(host, 'Brass Key').kind, 'goods');
        const live = JSON.stringify(host.head().domains.inventory);
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head().domains.inventory), live, 'replay after both');
    });
}

test('a story consumable made a supply goes back to Use, and to nothing else; rebuild equals live', async t => {
    installFakeDom();
    const host = await start(t, true);
    await host.send('Pack.', reply('Packed.', ['+ item Healing Draught | kind: consumable']));
    const draught = () => bagOf(host).items.find(item => item.name === 'Healing Draught');
    assert.equal((await host.sdk.command('inventory.edit', { stack: draught().stack, kind: 'supply' })).ok, true);
    assert.equal((await host.sdk.command('inventory.edit', { stack: draught().stack, kind: 'goods' })).ok, false);
    assert.equal((await host.sdk.command('inventory.edit', { stack: draught().stack, kind: 'supply' })).ok, true, 'saved again: the first kind is still kept');
    const out = await host.sdk.command('inventory.edit', { stack: draught().stack, kind: 'consumable' });
    assert.equal(out.ok, true, out.message);
    assert.equal(defNamed(host, 'Healing Draught').kind, 'consumable');
    assert.equal('wasKind' in defNamed(host, 'Healing Draught'), false);
    const live = JSON.stringify(host.head().domains.inventory);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.inventory), live);
});

test('equipment cannot be made a supply', async t => {
    installFakeDom();
    const host = await start(t, true);
    await host.send('Arm.', reply('Armed.', ['+ item Iron Sword']));
    const sword = bagOf(host).items.find(item => item.name === 'Iron Sword');
    assert.equal(sword.kind, 'gear');
    const refused = await host.sdk.command('inventory.edit', { stack: sword.stack, kind: 'supply' });
    assert.equal(refused.ok, false);
    assert.equal(defNamed(host, 'Iron Sword').kind, 'equipment');
});

// (owner, 21 Dec: anything used up counts by its pieces in qty; one used is qty one less, the lot and its note stay)
test('a supply counted by its pieces: one used lowers qty and keeps the note, a restock adds to the one entry; a potion too', async t => {
    installFakeDom();
    const host = await start(t, true);
    const FLASK = 'Flask of sweet goat-milk';
    await host.send('Buy.', reply('Bought.', [`+ item ${FLASK} | qty: 4 | kind: supply | note: 8 feedings`, '+ item Healing Potion | qty: 3 | kind: consumable']));
    await host.send('Feed.', reply('The kid drinks.', [`- item ${FLASK} | qty: 1`]));
    assert.deepEqual([stackNamed(host, FLASK).qty, stackNamed(host, FLASK).note, defNamed(host, FLASK).kind], [3, '8 feedings', 'supply']);
    await host.send('On.', 'On.');
    assert.match(sentTail(host), new RegExp(`^Supplies: .*${FLASK} ×3 \\(8 feedings\\)`, 'm'));
    await host.send('Market.', reply('More milk.', [`+ item ${FLASK} | qty: 2 | note: 8 feedings`]));
    assert.deepEqual(bagOf(host).items.filter(item => item.name === FLASK).map(item => item.qty), [5], 'one entry');
    await host.send('Days.', reply('Two days of feeding.', [`~ item ${FLASK} | qty: 2`]));
    assert.equal(stackNamed(host, FLASK).qty, 2);
    const used = await host.sdk.command('inventory.consume', { stack: stackNamed(host, FLASK).stack });
    assert.equal(used.ok, true, used.message);
    assert.deepEqual([stackNamed(host, FLASK).qty, stackNamed(host, FLASK).note], [1, '8 feedings'], 'the Bag\'s use takes one piece');
    await host.send('Drink.', reply('I drank one.', ['- item Healing Potion | qty: 1 | used: yes']));
    // (a restock line without the note makes a second lot beside it, as any other note does; the Supplies line joins them)
    await host.send('Market.', reply('More milk.', [`+ item ${FLASK} | qty: 2`]));
    assert.deepEqual(bagOf(host).items.filter(item => item.name === FLASK).map(item => item.qty).sort(), [1, 2]);
    await host.send('On.', 'On.');
    assert.match(sentTail(host), new RegExp(`${FLASK} ×3 \\(8 feedings\\)`));
    assert.equal(stackNamed(host, 'Healing Potion').qty, 2);
    const live = JSON.stringify(host.head().domains.inventory);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.inventory), live, 'replay');
});

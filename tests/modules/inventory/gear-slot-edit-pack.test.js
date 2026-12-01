// The slot-only Edit on a pack's gear: replay equals live, and a cast member's signature piece is never moved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, hostAvailable } from '../../../testkit/index.js';
import { validatePack } from '../../../packs/validate.js';
import { pack } from '../../packs/helpers/fixtures.js';
import { writeKeepsakes } from './gear-keepsakes.helpers.js';

const available = await hostAvailable();
const skip = available.ok ? false : available.reason;
const reply = (...lines) => `The tide turns.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const ITEMS = [
    { name: 'Cane Sword', kind: 'equipment', slot: 'weapon', rarity: 'uncommon' },
    { name: 'Oak Buckler', kind: 'equipment', slot: 'shield', rarity: 'common' },
    { name: 'Tin Ring', kind: 'equipment', slot: 'accessory', rarity: 'common' },
    { name: 'Rusty Spear', kind: 'equipment', slot: 'weapon', rarity: 'common' },
    { name: 'Iron Guild Tag', kind: 'equipment', slot: 'accessory', rarity: 'rare' },
    { name: 'Blank Token', kind: 'equipment', rarity: 'rare' },
];
const MARA = { id: 'npc_mara', name: 'Mara', aliases: [], gear: ['Cane Sword', 'Oak Buckler', 'Tin Ring'] };
const ACTORS = { id: 'zz-party', version: '0.0.0', queries: { 'party.actors': () => [{ id: 'ac_mara0001', name: 'Mara' }, { id: 'ac_wessel01', name: 'Wessel' }] } };

async function world(t, { gear = true } = {}) {
    t.mock.method(console, 'warn', () => {});
    const raw = pack({ content: { items: ITEMS } });
    const built = validatePack(raw);
    assert.equal(built.ok, true, JSON.stringify(built.errors));
    const host = await createHost({
        modules: [ACTORS],
        settings: { features: {},
            packs: [{ id: built.pack.id, version: built.pack.version, enabled: true, kind: raw.kind, source: 'file', origin: 'test', pack: raw }], selected: { [raw.kind]: raw.id } },
    });
    t.after(() => host.close());
    host.packId = built.pack.id;
    await host.send('Begin.', 'Opening.');
    await writeKeepsakes(host, [MARA]);
    return host;
}
const row = (host, name) => host.sdk.query('inventory.items').find(item => item.name === name && !item.bound);
const inv = host => host.head().domains.inventory;
const defNamed = (host, name) => Object.values(inv(host).defs).find(def => def.name === name);

test('a pack piece takes the reader\'s slot, keeps it past later lines, and a rebuild says the same; its rarity is the pack\'s', { skip }, async t => {
    const host = await world(t);
    await host.send('Loot.', reply('+ item Rusty Spear'));
    const stack = row(host, 'Rusty Spear').stack;
    assert.ok(defNamed(host, 'Rusty Spear').id.startsWith('pack.'));
    const refused = await host.sdk.command('inventory.edit', { stack, rarity: 'rare' });
    assert.equal(refused.ok, false);
    assert.match(refused.message, /come from the pack/);
    const out = await host.sdk.command('inventory.edit', { stack, slot: 'off-hand' });
    assert.equal(out.ok, true, out.message);
    await host.send('More.', reply('+ item Rusty Spear'));
    assert.equal(defNamed(host, 'Rusty Spear').slot, 'off-hand');
    const live = JSON.stringify(inv(host));
    host.store.rebuild();
    assert.equal(JSON.stringify(inv(host)), live);
});

test('a pack piece saves a new slot and a new name together, the same on a rebuild and a Re-read', { skip }, async t => {
    const host = await world(t);
    await host.send('Loot.', reply('+ item Rusty Spear'));
    const loot = host.ctx.chat.length - 1;
    const out = await host.sdk.command('inventory.edit', { stack: row(host, 'Rusty Spear').stack, slot: 'off-hand', name: 'Old Pike' });
    assert.equal(out.ok, true, out.message);
    assert.equal(defNamed(host, 'Old Pike').slot, 'off-hand');
    await host.send('More.', reply('+ coin 2'));
    const live = JSON.stringify(inv(host));
    host.store.rebuild();
    assert.equal(JSON.stringify(inv(host)), live);
    const read = await host.turn.reread(loot);
    assert.equal(read.ok, true, read.message);
    assert.equal(JSON.stringify(inv(host)), live);
    assert.deepEqual(host.store.problems(), []);
});

test('a pack item keeps its kind: a later grant by its ID takes the chat\'s copy of the definition', { skip }, async t => {
    const host = await world(t);
    await host.send('Loot.', reply('+ item Rusty Spear'));
    const stack = row(host, 'Rusty Spear').stack;
    const before = JSON.stringify(inv(host));
    const out = await host.sdk.command('inventory.edit', { stack, kind: 'goods' });
    assert.equal(out.ok, false);
    assert.match(out.message, /come from the pack/);
    assert.equal(host.sdk.query('gear.view', {}).rows[stack].kindEdit, undefined);
    assert.equal(JSON.stringify(inv(host)), before);
});

// Supplies in the tail: which items count, that they come first with more of their note, and the upkeep line after the story day turns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { TAIL_KEY } from '../../../core/turn.js';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { isSupply } from '../../../modules/inventory/prompt-parts/supply.js';
import { listItems } from '../../../modules/inventory/queries.js';
import { unchangedSupplyNames, upkeepCue } from '../../../modules/inventory/prompt-parts/upkeep.js';

const goods = (name, note = '') => ({ name, note, kind: 'goods' });
const CURRENCY = { name: 'gold', plural: 'gold', short: '' };

test('a supply is of kind supply, or goods, material or quest whose NAME ends on a supply word; never by its note, equipment, a paper or a healing thing', () => {
    for (const item of [goods('Lamp Oil'), goods('Torches'), goods('Smoked Eel'), goods('Salt pork'), { name: 'Hay', kind: 'material' }, { name: 'Tarred Sack', kind: 'supply' }]) assert.equal(isSupply(item), true, item.name);
    for (const item of [goods('Party River Rations & Slingbags'), goods('Slingbags', '6-day smoked eel, biscuit & salt-plum provisions'), goods('Healer\'s Pouch', 'two BANDAGES left'),
        goods('Bundle', 'dry firewood'), goods('Waterproof Cloak'), goods('Oilskin'), goods('Fishing Rod'), goods('Tin water-flask'), goods('Rope', 'a salesman\'s'),
        { name: 'Torch', kind: 'equipment' }, goods('Healing Salve'), goods('Minor Healing Draught')]) assert.equal(isSupply(item), false, `${item.name} ${item.note}`);
    assert.equal(isSupply({ name: 'Red Vial', note: '', kind: 'consumable' }), false);
});

test('paperwork is never a supply, whatever its words say', () => {
    for (const item of [goods('Ration Pass'), goods('Medicine Ledger'), goods('Guild Warrant', 'for the wine and ale'), { name: 'Letter', note: 'about the water', kind: 'quest' },
        { name: 'Provisions Tally', note: '', kind: 'material' }]) assert.equal(isSupply(item), false, item.name);
});

const inventoryOf = items => ({
    domains: { inventory: {
        defs: Object.fromEntries(items.map((item, i) => [`d${i}`, { id: `d${i}`, name: item.name, kind: item.kind ?? 'goods' }])),
        stacks: Object.fromEntries(items.map((item, i) => [`s${i}`, { id: `s${i}`, def: `d${i}`, owner: item.owner ?? 'party', qty: 1, equipped: item.equipped ?? null, note: item.note ?? '' }])),
        wallets: {},
    } },
});
const tailOf = (items, more = {}) => inventoryTail(inventoryOf(items), { currency: CURRENCY, chars: 2000, optionalChars: 800, ...more });

test('one Supplies line comes before the Carried lines: yours, a companion\'s with the holder; only their notes keep 80 characters', () => {
    const long = '6-day smoked eel, biscuit and salt-plum provisions in four waxed-canvas slingbags, one each';
    const other = 'an old map of the river with every ford, weir and landing marked in red ink';
    const { lines } = tailOf([
        { name: 'Anchor', note: other }, { name: 'Bell' }, { name: 'Packs', note: long, kind: 'supply' }, { name: 'Zinc Torches' }, { name: 'Tarred Sack', kind: 'supply' },
        { name: 'Awl', owner: 'npc' }, { name: 'Yeast Bread', owner: 'npc' },
    ]);
    assert.deepEqual(lines.slice(0, -1).map(line => line.slice(0, line.indexOf(':'))), ['Supplies', 'Carried', 'Carried (npc)']);
    const [supplies, carried, rest] = lines.slice(0, -1);
    assert.ok(/; npc: Yeast Bread$/.test(supplies), supplies);
    for (const name of ['Packs', 'Zinc Torches', 'Tarred Sack']) assert.ok(supplies.includes(name) && !carried.includes(name), name);
    assert.ok(rest.includes('Awl') && !rest.includes('Yeast Bread'));
    const noteOf = (line, name) => line.slice(line.indexOf(`${name} (`) + name.length + 2).split(')')[0];
    assert.ok(noteOf(supplies, 'Packs').length > 60 && noteOf(supplies, 'Packs').length <= 80, supplies);
    assert.ok(noteOf(carried, 'Anchor').length <= 40, carried);
});

test('no supply, no Supplies line; with little room the names are told before their notes', () => {
    assert.equal(tailOf([{ name: 'Rope' }]).lines.some(line => line.startsWith('Supplies')), false);
    const noted = [{ name: 'Bread', note: 'about a week of it, stale but sound' }, { name: 'Hard Cheese', note: 'two wheels' }];
    assert.equal(tailOf(noted).lines[0], 'Supplies: Bread (about a week of it, stale but sound), Hard Cheese (two wheels)');
    assert.equal(tailOf(noted, { chars: 70 }).lines[0], 'Supplies: Bread, Hard Cheese');
});

test('supplies take the required room first; with only supplies there is no Carried line', () => {
    const tight = tailOf([...Array.from({ length: 20 }, (_, i) => ({ name: `Trinket number ${i}` })), { name: 'Bread' }], { chars: 150 });
    assert.ok(tight.lines[0] === 'Supplies: Bread', tight.lines.join('\n'));
    assert.match(tight.optional[0], /^Also carried: /);
    assert.deepEqual(tailOf([{ name: 'Bread' }]).lines.slice(0, -1), ['Supplies: Bread']);
});

test('the new-day line is a required line that names the supplies the reply did not change', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `Trinket number ${i}` }));
    const now = inventoryOf([{ name: 'Bread' }, ...many]);
    const tail = inventoryTail(now, { currency: CURRENCY, chars: 120, optionalChars: 400, days: 2, before: now });
    const cue = upkeepCue(2, ['Bread']);
    assert.ok(tail.lines.includes(cue) && !tail.optional.includes(cue), 'required, not optional');
    assert.ok(tail.optional.slice(0, -1).join('\n').length <= 400, 'within the optional room');
    const lamp = inventoryOf([{ name: 'Oil Lamp', equipped: 'off-hand' }]);
    assert.equal(inventoryTail(lamp, { currency: CURRENCY, chars: 2000, optionalChars: 800, days: 1, before: lamp }).lines.some(line => /passed/.test(line)), false, 'a worn thing is told under Equipped, not as a supply');
    assert.equal(tailOf([{ name: 'Bread' }]).lines.some(line => /have passed|has passed/.test(line)), false, 'no day passed');
    assert.equal(tailOf([{ name: 'Rope' }], { days: 3, before: inventoryOf([{ name: 'Rope' }]) }).lines.some(line => /passed/.test(line)), false, 'no supply');
    assert.equal(upkeepCue(1, ['Bread']), '1 day has passed and these supplies were not changed for it: Bread. If the party used any, write ~ item Name | qty: how many are left (a note for what has no pieces), or qty: 0 when it is gone; if not, write nothing.');
    assert.match(upkeepCue(2, ['Bread']), /^2 days have passed and /);
    assert.equal(upkeepCue(2, []), null);
});

test('only the supplies the reply left alone are named, each with its holder or place; a new one counts as changed; the line stays near 320 characters', () => {
    const was = inventoryOf([{ name: 'Bread' }, { name: 'Dried Eel', note: '3 days' }, { name: 'Oats', owner: 'ys', kind: 'supply' }, { name: 'Salt Pork', kind: 'supply' }]);
    const now = inventoryOf([{ name: 'Bread' }, { name: 'Dried Eel', note: '2 days' }, { name: 'Oats', owner: 'ys', kind: 'supply' }, { name: 'Salt Pork', kind: 'supply' }, { name: 'Cheese' }]);
    now.domains.inventory.stacks.s1.qty = 1;
    was.domains.inventory.stacks.s3.qty = 2;
    const { lines } = inventoryTail(now, { currency: CURRENCY, chars: 2000, optionalChars: 800, days: 2, before: was });
    assert.ok(lines.includes(upkeepCue(2, ['Bread', 'Oats (ys)'])) || lines.includes(upkeepCue(2, ['Oats (ys)', 'Bread'])), lines.join('\n'));
    const crowd = inventoryOf(Array.from({ length: 40 }, (_, i) => ({ name: `Barrel of Provisions ${i}`, kind: 'supply' })));
    const long = inventoryTail(crowd, { currency: CURRENCY, chars: 9000, optionalChars: 800, days: 2, before: crowd }).lines.find(line => /passed/.test(line));
    assert.ok(long.length <= 340 && / and \d+ more\./.test(long), long);
});

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
async function start(t, first = ['~ time March 3, 1200, 06:00 pm', '+ item Smoked Eel | qty: 6']) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [createModule()] });   // (the Director owns the story clock)
    t.after(() => host.close());
    await host.send('Hello.', reply('The road.', first));
    return host;
}
const sentTail = host => host.st.promptLog.filter(entry => entry.key === TAIL_KEY && entry.value).at(-1)?.value ?? '';
const cueIn = text => text.split('\n').find(line => / passed and these supplies/.test(line)) ?? null;
// What the next send is told: the reader's message with a plain reply.
async function told(host, answer = 'On.') { await host.send('Go on.', answer); return cueIn(sentTail(host)); }

test('the reply after the day turns is asked once; the same day and the replies after are not', async t => {
    const host = await start(t);
    assert.equal(await told(host, reply('Dusk.', ['~ time March 3, 1200, 11:00 pm'])), null, 'the first clock: no day before it');
    assert.equal(await told(host, reply('Morning.', ['~ time March 4, 1200, 07:00 am'])), null, 'the same day');
    assert.equal(await told(host), upkeepCue(1, ['Smoked Eel']), 'next morning');
    assert.equal(await told(host), null, 'a reply with no clock sends nothing');
});

test('a day on: a reply that only lowered a supply\'s count asks nothing about it', async t => {
    const host = await start(t);
    await host.send('Dusk.', reply('Dusk.', ['~ time March 3, 1200, 11:00 pm']));
    assert.equal(await told(host, reply('Morning; we eat.', ['~ time March 4, 1200, 07:00 am', '- item Smoked Eel | qty: 1'])), null);
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Smoked Eel').qty, 5);
});

test('a two-day skip says 2 days, and swipe, regenerate, Re-read and reload send the same tail', async t => {
    const host = await start(t);
    await host.send('We ride.', reply('Two days on.', ['! time +2d']));
    await host.send('Camp.', 'Camp.');
    const first = sentTail(host);
    assert.equal(cueIn(first), upkeepCue(2, ['Smoked Eel']));
    await host.swipe('Camp, retold.');
    assert.equal(sentTail(host), first, 'swipe');
    await host.regenerate('Camp again.');
    assert.equal(sentTail(host), first, 'regenerate');
    const jump = host.ctx.chat.length - 3;
    assert.equal((await host.turn.reread(jump)).ok, true);
    await host.regenerate('Camp once more.');
    assert.equal(sentTail(host), first, 'after a Re-read of the reply that moved the clock');
    await host.turn.onChatChanged();
    await host.regenerate('Camp after a reload.');
    assert.equal(sentTail(host), first, 'reload');
});

test('no supply, or no clock: nothing is asked', async t => {
    const bare = await start(t, ['~ time March 3, 1200, 06:00 pm', '+ item Rope']);
    await bare.send('Ride.', reply('On.', ['! time +2d']));
    assert.equal(await told(bare), null, 'no supply');
    const clockless = await start(t, ['+ item Bread']);
    assert.equal(await told(clockless, reply('Days go by.', ['~ item Bread | note: stale'])), null);
    assert.equal(await told(clockless), null, 'no clock');
});

test('a supply on a mount stabled at the scene is named when the reply left it alone', () => {
    const state = inventoryOf([{ name: 'Hay', kind: 'supply' }, { name: 'Oats', kind: 'supply' }]);
    const inv = state.domains.inventory;
    const rows = listItems(inv).map(row => ({ ...row, place: 'North-Mire stable', mount: 'Grey mule' }));
    assert.deepEqual(unchangedSupplyNames(rows, inv, state, owner => owner), ['Hay (at North-Mire stable)', 'Oats (at North-Mire stable)']);
    const more = inventoryOf([{ name: 'Hay', kind: 'supply' }, { name: 'Oats', kind: 'supply' }]);
    more.domains.inventory.stacks.s0.qty = 3;
    assert.deepEqual(unchangedSupplyNames(rows, inv, more, owner => owner), ['Oats (at North-Mire stable)']);
});

test('a middle delete leaves the same new-day line', async t => {
    const host = await start(t);
    await host.send('Rest.', reply('A pause.', ['~ item Smoked Eel | note: dry']));
    await host.send('We ride.', reply('Two days on.', ['! time +2d']));
    await host.send('Camp.', 'Camp.');
    assert.equal(cueIn(sentTail(host)), upkeepCue(2, ['Smoked Eel']));
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => /A pause\./.test(message.mes)));
    await host.turn.onChatChanged();
    await host.regenerate('Camp again.');
    assert.equal(cueIn(sentTail(host)), upkeepCue(2, ['Smoked Eel']), 'the eel keeps its first note: the later reply left it alone');
});

test('a reply that already wrote the food down leaves it out: nothing is asked twice', async t => {
    const host = await start(t);
    await host.send('We ride.', reply('Two days on.', ['! time +2d', '~ item Smoked Eel | qty: 2']));
    assert.equal(await told(host), null, 'the reply changed the eel');
    const again = await start(t);
    await again.send('We ride.', reply('Two days on.', ['! time +2d', '+ item Hard Cheese']));
    assert.equal(await told(again), upkeepCue(2, ['Smoked Eel']), 'a supply it added counts as changed');
});

test('food of someone who is not travelling with you stays on their own Carried line and is not asked about after a day', () => {
    const now = inventoryOf([{ name: 'Bread' }, { name: 'Smoked Eel', kind: 'supply', owner: 'npc_gone' }]);
    const loads = [{ owner: 'party', name: 'Rav', load: 1, limit: 30 }];
    const { lines } = inventoryTail(now, { currency: CURRENCY, chars: 2000, optionalChars: 800, days: 2, before: now, loads });
    assert.ok(lines.includes('Supplies: Bread') && lines.includes('Carried (npc_gone): Smoked Eel'), lines.join('\n'));
    assert.ok(lines.includes(upkeepCue(2, ['Bread'])), 'only the party\'s food is asked about');
});

test('a supply told only in part is judged by all of it: hay on you and hay on a cart elsewhere, neither touched, is still named', () => {
    const state = inventoryOf([{ name: 'Hay', kind: 'supply' }, { name: 'Hay', kind: 'supply' }]);
    const inv = state.domains.inventory;
    assert.deepEqual(unchangedSupplyNames(listItems(inv).slice(0, 1), inv, state, owner => owner), ['Hay']);
});

test('how much is left stays told when the guaranteed and the optional lines hold it together; brackets at the end of a name are no part of it; a paper about one is none', () => {
    const noted = Array.from({ length: 6 }, (_, i) => ({ name: `Bread ${i} meat`, note: `about ${i + 2} days of it left in the sack` }));
    const { lines, optional } = tailOf(noted, { chars: 260, optionalChars: 400 });
    assert.ok(/ days of it left/.test(lines[0]) && optional.some(line => line.startsWith('Also supplies: ') && / days of it left/.test(line)), [...lines, ...optional].join('\n'));
    assert.deepEqual(['Rations (3 days)', 'Book of Herbs', 'Recipe for stew'].map(name => isSupply({ name, kind: 'goods', note: '' })), [true, false, false]);
});

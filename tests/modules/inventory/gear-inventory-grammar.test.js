// Gear in fights, inventory side (docs/v2/GEAR.md): repair, rarity limits, grammar words, compound names, reread itemIds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gearSlotOf, kindCarry, stepUp } from '../../../modules/inventory/gear.js';
import { validatePack } from '../../../packs/validate.js';
import { createHost } from '../../../testkit/index.js';
import { createCoreModule } from '../../../modules/scene/domains/index.js';
import { createHarness, line } from './helpers/fake-ctx.js';
import { core, stocked } from './fixtures.js';
import { pack } from '../../packs/helpers/fixtures.js';
import { FIGHT, ITEM_LINE, ON, SUPPLY_WORDS, defNamed, equip, fresh, reply, staticOf, tail, wear } from './gear-inventory.helpers.js';
import { INVENTORY_PROMPT_BLOCKS } from '../../../modules/inventory/prompt-blocks.js';
// (the static prompt fills {{user}} with the reader's name: "You" on the test host)
// (the fourth, mounts as items, is sent only with Transport off)
const [DESC_TEACH, CARRY_TEACH, MOUNT_TEACH, , GIVEN_TEACH, CAMP_TEACH, TIDY_TEACH, WEIGHT_TEACH] = INVENTORY_PROMPT_BLOCKS.map(block => block.text.replace(/\{\{user\}\}/g, 'You'));
const BAG_TEACH = `${CARRY_TEACH} ${MOUNT_TEACH}`;

test('repair in the story: mend is one condition word up, restore is back to Good; a broken piece is mended too; the prompt words follow', async t => {
    assert.deepEqual([0, 39, 69, 100].map(cond => stepUp(cond)), [39, 69, 100, 100]);
    assert.equal(stepUp(0, true), 100);
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Cane Sword | rarity: rare | equipped: weapon']));
    const gear = () => host.sdk.query('inventory.gear', { owner: 'party' });
    const sword = () => wear(host, 'Cane Sword').stack;
    const condNow = () => host.sdk.query('inventory.condition', { stack: sword() }).cond;
    const next = async text => { await host.send('Go.', reply('On.', [text])); await host.send('Go.', reply('On.', ['+ coin 1'])); };
    await host.send('Hit.', reply('Blows.', ['~ hit weapon 3']));
    assert.deepEqual([condNow(), gear().slots.weapon.broken], [0, true], 'broken');
    await next('~ item Cane Sword — the smith reground it | repair: mend');
    assert.equal(host.sdk.receipts().at(-2).receipt.summary, 'Cane Sword is mended (0 → 39/100).');
    assert.deepEqual([condNow(), gear().slots.weapon.broken], [39, false], 'torn');
    assert.match(tail(host), /^Equipped: Cane Sword \(torn\)$/m);
    await next('~ item Cane Sword | repair: patched');
    assert.match(tail(host), /^Equipped: Cane Sword \(worn\)$/m);
    await next('~ item Cane Sword | repair: mended');
    assert.equal(condNow(), 100);
    assert.match(tail(host), /^Equipped: Cane Sword$/m, 'Good: unmarked again');
    await host.send('Hit.', reply('Blows.', ['~ hit weapon 3']));
    await next('~ item Cane Sword — reforged | repair: restore');
    assert.deepEqual([condNow(), gear().slots.weapon.broken], [100, false], 'restore goes straight back to Good');
    // Twice in one reply: the second is refused (once per piece per reply); a word that means nothing is refused.
    await host.send('Hit.', reply('Blows.', ['~ hit weapon 2']));
    await host.send('Smith.', reply('Work.', ['~ item Cane Sword | repair: mend', '~ item Cane Sword | repair: mend']));
    assert.equal(condNow(), 69, 'one step, once');
    await host.send('Smith.', reply('Work.', ['~ item Cane Sword | repair: shiny']));
    assert.equal(condNow(), 69);
    // Replay: a swipe takes the repair back with its reply; a rebuild and a reload agree.
    const view = () => JSON.stringify([condNow(), gear().slots.weapon]);
    await host.send('Smith.', reply('Work.', ['~ item Cane Sword | repair: restore']));
    assert.equal(condNow(), 100);
    const live = view();
    host.store.rebuild();
    assert.equal(view(), live, 'a rebuild equals live');
    const loaded = await createHost({ modules: [FIGHT], st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
    t.after(() => loaded.close());
    assert.equal(JSON.stringify(loaded.sdk.query('inventory.gear', { owner: 'party' }).slots), JSON.stringify(gear().slots));
    await host.swipe(reply('No smith after all.', ['+ coin 1']));
    assert.equal(condNow(), 69, 'the swipe took the repair back');
});

test('rarity limits: legendary only when the same reply earned it, else epic with one Problems line', () => {
    const problems = [];
    const earned = { id: 'zz-earned', name: 'earned', version: '0.0.0', queries: { 'story.legendaryEarned': () => true } };
    const make = (modules, placeName) => {
        const module = createCoreModule({ hooks: () => [], settings: () => ({}), problem: entry => problems.push(entry) });
        const state = stocked(module);
        if (placeName) state.domains.scene.place = { name: placeName, kind: '', region: '' };
        return createHarness([module, ...modules], { state });
    };
    const rarityOf = (h, name) => Object.values(h.state.domains.inventory.defs).find(item => item.name === name).rarity;
    const give = (h, name, rarity) => assert.equal(h.capture(line('+', 'item', name, { rarity }), ON).ok, true);
    // Without anything that earned it: epic, and one line says so.
    const plain = make([], null);
    give(plain, 'Sun Blade', 'legendary');
    give(plain, 'Moon Blade', 'epic');
    assert.deepEqual([rarityOf(plain, 'Sun Blade'), rarityOf(plain, 'Moon Blade')], ['epic', 'epic']);
    assert.equal(problems.length, 1, 'one Problems line, for the held one only');
    assert.match(problems[0].message, /Sun Blade was written legendary; the story's items reach epic here \(legendary needs a quest completed or a hard fight won in the same reply\)\./);
    // Earned: legendary stays.
    const won = make([earned], null);
    give(won, 'Sun Blade', 'legendary');
    assert.equal(rarityOf(won, 'Sun Blade'), 'legendary');
    assert.equal(problems.length, 1);
    // The pack's place is validated.
    const place = loot => ({ name: 'Mill Road', x: 1, y: 2, ...(loot === undefined ? {} : { loot }) });
    const check = loot => validatePack(pack({ content: { places: [place(loot)] } }));
    assert.equal(check({ maxRarity: 'rare' }).ok, true, JSON.stringify(check({ maxRarity: 'rare' }).errors));
    assert.deepEqual(check({ maxRarity: 'rare' }).pack.content.places[0].loot, { maxRarity: 'rare' });
    assert.equal(check(undefined).ok, true);
    for (const bad of [{ maxRarity: 'mythic' }, {}, { maxRarity: 'rare', extra: 1 }, 'rare']) assert.equal(check(bad).ok, false, JSON.stringify(bad));
});

test('a place\'s loot.maxRarity lowers the ceiling for the area, by name or alias; other places have none', async t => {
    const places = [
        { name: 'Mill Road', aliases: ['the road'], x: 1, y: 2, loot: { maxRarity: 'uncommon' } },
        { name: 'Vault', x: 3, y: 4 },
    ];
    const raw = pack({ content: { places } });
    const built = validatePack(raw);
    assert.equal(built.ok, true, JSON.stringify(built.errors));
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ settings: { features: { 'story-block.rpg': true }, packs: [{ id: built.pack.id, version: built.pack.version, enabled: true, kind: raw.kind, source: 'file', origin: 'test', pack: raw }], selected: { [raw.kind]: raw.id } } });
    t.after(() => host.close());
    await host.send('Hello.', reply('The road.', ['~ place Mill Road']));
    const rarity = name => defNamed(host, name).rarity;
    await host.send('Loot.', reply('Gear.', ['+ item Sun Blade | rarity: epic', '+ item Plain Sword | rarity: common']));
    assert.deepEqual([rarity('Sun Blade'), rarity('Plain Sword')], ['uncommon', 'common'], 'the area\'s ceiling');
    assert.match(host.turn.problems().map(problem => problem.message).join(' '), /Sun Blade was written epic; the story's items reach uncommon here/);
    await host.send('Go.', reply('The vault.', ['~ place Vault']));
    await host.send('Loot.', reply('Gear.', ['+ item Moon Blade | rarity: epic']));
    assert.equal(rarity('Moon Blade'), 'epic', 'no loot field: no extra limit');
    await host.send('Back.', reply('Home.', ['~ place the road']));
    await host.send('Loot.', reply('Gear.', ['+ item Star Blade | rarity: rare']));
    assert.equal(rarity('Star Blade'), 'uncommon', 'found by alias');
});

// GR-P2a: the narrator's item words (kind, rarity, equipped, wear, repair) in the static grammar.

test('the item grammar names the gear words (one short line) and stays byte-identical reply to reply', async t => {
    const host = await fresh(t);
    const first = staticOf(host);
    const line = first.split('\n').find(text => text.startsWith('+ item Name'));
    assert.ok(line, 'the item grammar line');
    assert.ok(line.endsWith(`${SUPPLY_WORDS} ${DESC_TEACH} ${WEIGHT_TEACH} ${BAG_TEACH} ${GIVEN_TEACH} ${CAMP_TEACH} ${TIDY_TEACH}`), 'the supplies, description and Bag sentences end the line');
    const added = line.slice(ITEM_LINE.length, -`${SUPPLY_WORDS} ${DESC_TEACH} ${WEIGHT_TEACH} ${BAG_TEACH} ${GIVEN_TEACH} ${CAMP_TEACH} ${TIDY_TEACH}`.length);
    assert.ok(added.length <= 400, `the gear words take ${added.length} characters`);
    assert.doesNotMatch(added, /DEX|stats/);
    for (const word of ['kind: weapon|armour|shield|head|cloak|feet|accessory|bag', 'rarity: common|uncommon|rare|epic|legendary', 'equipped: slot', 'wear: scuff|tear|ruin', 'repair: mend|restore', 'gear the story makes special (enchanted, masterwork, blessed)', 'ordinary gear needs none']) assert.ok(added.includes(word), word);
    await host.send('Loot.', reply('Gear.', ['+ item Iron Sword | rarity: rare | equipped: weapon']));
    await host.send('Again.', reply('More.', ['+ item Rope']));
    assert.equal(staticOf(host), first, 'the same bytes after two more replies');
});

test('a reply written with the grammar\'s words applies slot, rarity, equipped, wear and repair; stat words are not read', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Plain Thing | kind: weapon | rarity: rare | DEX: +1 | AGI: +1 | equipped: weapon', '+ item Fur Mantle | kind: cloak | rarity: uncommon | AGI: +1 | equipped: cloak']));
    const blade = defNamed(host, 'Plain Thing');
    assert.deepEqual([blade.slot, blade.rarity], ['weapon', 'rare']);
    const gear = host.sdk.query('inventory.gear', { owner: 'party' });
    assert.deepEqual([gear.slots.weapon.name, gear.slots.cloak.name], ['Plain Thing', 'Fur Mantle']);
    assert.deepEqual([blade.stats, gear.slots.cloak.rarity], [{}, 'uncommon']);
    await host.send('Fight.', reply('Torn.', ['~ item Plain Thing — struck | wear: ruin']));
    await host.send('Fight.', reply('Torn.', ['~ item Plain Thing — struck again | wear: ruin']));
    await host.send('Fight.', reply('Torn.', ['~ item Plain Thing — struck again | wear: ruin']));
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).slots.weapon.broken, true, 'three ruins break it');
    await host.send('Smith.', reply('Mended.', ['~ item Plain Thing — reforged | repair: restore']));
    const after = host.sdk.query('inventory.gear', { owner: 'party' });
    assert.equal(after.slots.weapon.broken, false);
});

test('a name\'s length never decides whether a piece can be equipped: 12 and 13+ letters, spaced or one word, equip alike', () => {
    for (const name of ['Iron Sword', 'Twelveletter Sword', 'Thirteenletter Sword', 'Oakheart Longbow of Bluewatch', 'Antidisestablishmentarian Sword']) {
        assert.equal(gearSlotOf(null, name), 'weapon', name);
    }
    assert.equal(gearSlotOf(null, 'Thirteenletters'), null, 'a name with no slot word has none, at any length');
});

test('a real compound gear word is read as a whole word (Longsword, Warhammer, Breastplate, Iron Gauntlet); look-alikes are goods', () => {
    const slots = { 'Longsword': 'weapon', 'Steel Longsword': 'weapon', 'Warhammer': 'weapon', 'Oakheart Longbow of Bluewatch': 'weapon', 'Breastplate': 'body', 'Chainmail': 'body', 'Steel Greatswords': 'weapon', 'Quarterstaff': 'weapon', 'Platemail': 'body', 'Iron Gauntlet': 'accessory', 'Leather Gauntlets': 'accessory' };
    for (const [name, slot] of Object.entries(slots)) assert.equal(gearSlotOf(null, name), slot, name);
    for (const name of ['Password', 'Rainbow Trout', 'Elbow Grease', 'Overwhelm Draught', 'Template', 'Email', 'Wardrobe Key', 'Spring Water', 'Escape Plan',
        'Lucky Horseshoe', 'Snowshoes', 'Overshoes', 'Reboot Manual', 'Wineboot', 'Windshield Wiper', 'Heatshield', 'Bookshield', 'Crossword Puzzle', 'Crosswords', 'Flagstaff', 'Mainstaff', 'Ironhelmet']) assert.equal(gearSlotOf(null, name), null, name);
});

test('story lines and the hand form: a long or compound name becomes equipment and the card\'s Equip puts it on', async t => {
    const host = await fresh(t);
    const names = ['Twelveletter Sword', 'Thirteenletter Sword', 'Longsword', 'Oakheart Longbow of Bluewatch', 'Iron Gauntlet'];
    await host.send('Loot.', reply('Gear.', names.map(name => `+ item ${name}`)));
    for (const name of names) {
        assert.equal(wear(host, name).kind, 'equipment', name);
        await equip(host, name);
        assert.ok(wear(host, name).equipped, name);
    }
    for (const name of ['Handmade Greatsword Bearing Name', 'Warhammer']) {
        const added = await host.sdk.command('inventory.add', { name, qty: 1, kind: 'equipment', owner: 'party' });
        assert.equal(added.ok, true, `${name}: ${added.message}`);
        await equip(host, name);
    }
});

test('carry table: every kind and plural, unknown stays 20', () => {
    const kinds = { pony: 30, horse: 40, mule: 50, donkey: 50, 'pack animal': 50, 'pack horse': 50, cart: 60, barrow: 60, 'hand-cart': 60, sledge: 60,
        carriage: 80, coach: 80, boat: 100, barge: 150, wagon: 150, ox: 20, '': 20 };
    for (const [kind, value] of Object.entries(kinds)) assert.equal(kindCarry(kind), value, kind);
    const plurals = { ponies: 30, horses: 40, mules: 50, donkeys: 50, carts: 60, barrows: 60, 'hand-carts': 60, sledges: 60, carriages: 80, coaches: 80, boats: 100, barges: 150, wagons: 150 };
    for (const [kind, value] of Object.entries(plurals)) assert.equal(kindCarry(kind), value, kind);
});

test('a Re-read that adds an earlier `+ item` line of the same item keeps the later stack ids, so the reader\'s equip stays (itemIds mark)', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('A find.', ['+ item Oak Dagger | rarity: uncommon']));
    await host.send('More.', reply('Another.', ['+ item Stone | qty: 3']));
    const dagger = wear(host, 'Oak Dagger').stack;
    await equip(host, 'Oak Dagger');
    const at = host.ctx.chat.findIndex(message => /A find/.test(message.mes));
    assert.ok(host.ctx.chat[at].mes.length > 0);
    host.ctx.chat[at].mes = reply('A find.', ['+ item Oak Dagger | rarity: common', '+ item Oak Dagger | rarity: uncommon']);
    const result = await host.turn.reread(at);
    assert.equal(result.ok, true, result.message);
    assert.equal(host.head().domains.inventory.stacks[dagger]?.equipped, 'weapon', 'the original stack keeps its id and stays worn');
    assert.equal(Object.values(host.head().domains.inventory.stacks).filter(item => host.head().domains.inventory.defs[item.def].name === 'Oak Dagger').length, 2);
    const again = await host.turn.reread(at);
    assert.equal(again.ok, true, again.message);
    assert.equal(host.head().domains.inventory.stacks[dagger]?.equipped, 'weapon');
});

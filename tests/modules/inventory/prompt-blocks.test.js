// The inventory's prompt blocks: the item teaching, and the money sentences that fill to the money line and the coin line the module writes now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INVENTORY_PROMPT_BLOCKS } from '../../../modules/inventory/prompt-blocks.js';
import { MONEY_PROMPT_BLOCKS } from '../../../modules/inventory/money-prompt-blocks.js';
import { DEFAULT_CURRENCY, moneyLine, coinLine } from '../../../modules/inventory/money.js';
import { fillTokens } from '../../../core/prompt-blocks/fill.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';

const ALL = [...INVENTORY_PROMPT_BLOCKS, ...MONEY_PROMPT_BLOCKS];
const byId = id => ALL.find(block => block.id === id);
const fill = (id, values) => fillTokens(byId(id).text, values);

test('every inventory block registers, and no id is repeated', () => {
    const registry = createBlockRegistry();
    for (const block of ALL) registry.register(block);
    const ids = ALL.map(block => block.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('the item teaching is the text the item grammar teaches now', () => {
    assert.match(byId('inventory.teach.desc').text, /^Only an item's first line may end "\| desc: what it is" \(at most 120 characters\)\.$/);
    assert.match(byId('inventory.teach.containers').text, /^An item put in a carried pack, quiver or pouch takes "\| in: Pack", and one loaded on a mount or cart takes "\| on: Brown mare"\. .*takes it back\. Clothes and other things bought or found for someone are items too: "\+ item Hooded grey shawl \| to: Ys" gives it to Ys: weapons and armour into Ys's Equipment, clothes and the rest into Ys's bag or Inventory; .*"\+ item Calfskin boots \| equipped"\. Arrows, bolts and the like are their own item in the quiver: \+ item Iron arrows \| qty: 16 \| in: Quiver\.$/);
});

test('a mount is one + mount line, and an item only with Transport off', () => {
    assert.match(byId('inventory.teach.mounts').text, /write only its \+ mount line, never a \+ item line for it too\. Stabling it is "~ mount Brown mare \| where: stabled at/);
    assert.match(byId('inventory.teach.mount-items').text, /^A new mount or cart is "\+ item Brown mare \| mount", .*what it carries stays on it\.$/);
});

test('the money line for the default currency fills from the single-unit sentence', () => {
    assert.equal(fill('inventory.money.single-unit', { article: '', name: 'gold', forms: '', plural: 'gold' }), moneyLine(DEFAULT_CURRENCY));
});

test('a named currency with a plural and a short form fills from the same sentence', () => {
    const mark = { name: 'mark', plural: 'marks', short: 'mk' };
    assert.equal(fill('inventory.money.single-unit', { article: 'the ', name: 'mark', forms: ' (plural: marks, short: mk)', plural: 'marks' }), moneyLine(mark));
});

test('a currency with coins that are not the name fills the introduction, then the coin line', () => {
    const crown = { name: 'crown', plural: 'crowns', coins: [{ name: 'shilling', plural: 'shillings', value: 12 }, { name: 'penny', plural: 'pence', value: 1 }] };
    const intro = fill('inventory.money.intro', { name: 'crown', plural_note: ' (plural: crowns)' });
    assert.equal(moneyLine(crown), `${intro} ${coinLine(crown)}`);
});

test('the coin line with coins worth more than one fills from the worth sentence', () => {
    const copper = { name: 'copper', plural: 'copper', coins: [{ name: 'copper', plural: 'coppers', value: 1 }, { name: 'silver', plural: 'silvers', value: 10 }] };
    assert.equal(moneyLine(copper), fill('inventory.money.coins-worth', { base: 'coppers', worth: '1 silver = 10 coppers', coin: 'silvers' }));
});

test('the tidy teaching is a block of its own (a reader who edited the older item blocks still gets it), with each line form it names', () => {
    const { text, id } = byId('inventory.teach.tidy');
    assert.equal(id, 'inventory.teach.tidy');
    for (const form of ['- item Name | qty: how many', '- item Name | qty: how many | from: the place', '"~ item Frieze cloak | equipped: none"', '"equipped: cloak" puts it on', '"| left at: Town / Loft"']) assert.ok(text.includes(form), form);
    assert.match(text, /^Add to an item already listed rather than naming it anew; keep one entry per kind of food or fodder, and restock a listed one with ~, not \+ \(new qty or note\)\. /);
    assert.match(text, /take the old ones off or write them gone in the same reply; a companion's, write gone\.$/);
    assert.equal(INVENTORY_PROMPT_BLOCKS.findIndex(block => block.id === 'inventory.teach.tidy'), 6, 'new, after the six older ones, not folded into an older block');
});

test('the weight teaching (itemWeight) is one short sentence of its own, last', () => {
    assert.equal(INVENTORY_PROMPT_BLOCKS.at(-1).id, 'inventory.teach.weight');
    assert.equal(byId('inventory.teach.weight').text, 'For something new, add the weight of one, like "| weight: 2": 0 paper or ring, 1 jar, 2 coat, 3 sword, 5 armour, 6 camping kit, 30 bathtub; no animals or carts.');
});

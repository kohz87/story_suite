// What is left at a place: in full where the scene is, names only in the same town, nothing elsewhere; a mount stabled across town does not make the place "here".
import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { placeParts } from '../../../modules/inventory/prompt-parts/place-lines.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: '' };
const def = (id, name, kind = 'goods') => ({ id, name, kind, stack: true });
const at = (id, d, place, extra = {}) => ({ id, def: d, owner: 'party', qty: 1, equipped: null, note: 'a note', place, ...extra });
const optionalAt = (scene, stacks, defs = {}) => inventoryTail({ domains: { scene: { place: { name: scene } }, inventory: { wallets: {}, defs: { r: def('r', 'Rope'), c: def('c', 'Cloak'), ...defs }, stacks } } },
    { currency: CURRENCY, chars: 2000, optionalChars: 800 }).optional;

test('in full where the scene is, names only in the same town, nothing elsewhere', () => {
    const stacks = { a: at('a', 'r', 'Thousand Sails / Oska\'s Cellar'), b: at('b', 'c', 'Thousand Sails / Bark-Kettle House'), d: at('d', 'r', 'Bluewatch Village / Herb-Close') };
    assert.deepEqual(optionalAt('Thousand Sails / Oska\'s Cellar', stacks), [
        'At Thousand Sails / Bark-Kettle House (same town, out of reach from here): Cloak',
        'At Thousand Sails / Oska\'s Cellar (here): Rope (a note)',
    ]);
    assert.deepEqual(optionalAt('Auvoth / Square', stacks), [], 'another town: nothing');
    assert.deepEqual(optionalAt('', stacks), [], 'no scene place: nothing');
});

test('the scene named by its town alone is where a place inside it is: told in full', () => {
    assert.deepEqual(optionalAt('Bluewatch Village', { d: at('d', 'r', 'Bluewatch Village / Herb-Close') }), ['At Bluewatch Village / Herb-Close (here): Rope (a note)']);
});

test('a mount stabled across town does not make the place here; one that names the scene does', () => {
    const defs = { m: def('m', 'Peat handcart', 'goods'), p: def('p', 'Plums') };
    const stacks = { m: at('m', 'm', 'Far Ford'), p: at('p', 'p', 'Far Ford', { in: 'm' }), k: at('k', 'c', 'Oxbow Court') };
    assert.deepEqual(optionalAt('Oxbow Court', stacks, defs).map(line => line.slice(0, 22)), ['At Oxbow Court (here):'], 'the cart at Far Ford is not told');
});

test('each thing is judged by its own place: a cart whose words name the scene is here, what else lies at those words is not', () => {
    const where = 'halted beside the gate of Oxbow Court';
    const row = (stack, name, extra = {}) => ({ stack, name, qty: 1, owner: 'party', place: where, note: '', ...extra });
    const rows = [row('a', 'Peat handcart', { mount: 'Peat handcart' }), row('b', 'Spare axle')];
    const parts = placeParts({ stacks: {}, defs: {} }, rows, 'Oxbow Court', list => list);
    assert.deepEqual(parts.map(part => part.label), [`At ${where} (here)`]);
    assert.ok(parts[0].phrases.every(phrase => !/Spare axle/.test(phrase)), JSON.stringify(parts));
});

test('a cart stabled at another place of the same town is not here, told once and by name', () => {
    const defs = { m: def('m', 'Peat handcart', 'goods'), p: def('p', 'Plums') };
    const rows = [{ stack: 'm', name: 'Peat handcart', qty: 1, owner: 'party', place: 'Harrow / Stable', note: '', mount: 'Peat handcart' }];
    assert.deepEqual(placeParts({ stacks: {}, defs }, rows, 'Harrow / Inn', list => list).map(part => part.label), ['At Harrow / Stable (same town, out of reach from here)']);
});

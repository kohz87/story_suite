// `inventory.armour`: the reader's worn armour (body) and shield (off-hand), and a companion's keepsakes by name; Worn or better counts, torn and broken do not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armourAnswer, soundIn } from '../../../modules/inventory/armour-answer.js';

const defs = {
    mail: { id: 'mail', name: 'Mail Shirt', kind: 'equipment', slot: 'body', rarity: 'uncommon' },
    shield: { id: 'shield', name: 'Oak Shield', kind: 'equipment', slot: 'off-hand', rarity: 'common' },
};
const worn = (id, def, place, cond) => ({ stack: { id, def, qty: 1, owner: 'party', equipped: place, note: '' }, cond });
const stateWith = (...pieces) => ({
    domains: { inventory: { defs, stacks: Object.fromEntries(pieces.map(({ stack }) => [stack.id, stack])) } },
});
const condFor = Object.fromEntries([['mail', 100], ['shield', 30]]);
const condOf = stack => condFor[stack.id] ?? 100;

test('a sound body piece is armour; the reader wears it', () => {
    const state = stateWith(worn('mail', 'mail', 'body', 100));
    assert.deepEqual(armourAnswer(state, {}, { condOf }), { owner: 'party', armour: true, shield: false, armourItem: 'Mail Shirt', shieldItem: null });
});

test('a torn shield is no shield, and a sound one is', () => {
    const shieldAt = cond => ({ condOf: () => cond });
    assert.equal(armourAnswer(stateWith(worn('shield', 'shield', 'off-hand', 30)), {}, shieldAt(30)).shield, false);
    assert.equal(armourAnswer(stateWith(worn('shield', 'shield', 'off-hand', 90)), {}, shieldAt(90)).shield, true);
});

test('nothing worn: no armour and no shield', () => {
    assert.deepEqual(armourAnswer(stateWith(), {}, { condOf }), { owner: 'party', armour: false, shield: false, armourItem: null, shieldItem: null });
});

test('a companion\'s armour is their keepsake named as armour; worn counts, torn does not', () => {
    assert.equal(armourAnswer(stateWith(), { owner: 'sai' }, { condOf, keepsakes: [{ name: 'Mail Shirt', description: 'worn' }] }).armour, true);
    assert.equal(armourAnswer(stateWith(), { owner: 'sai' }, { condOf, keepsakes: [{ name: 'Mail Shirt', description: 'torn' }] }).armour, false);
});

test('a companion\'s shield is a keepsake named as one; a bag is neither', () => {
    const keepsakes = [{ name: 'Oak Shield', description: 'fine' }, { name: 'Leather Satchel', description: '' }];
    const answer = armourAnswer(stateWith(), { owner: 'sai' }, { condOf, keepsakes });
    assert.deepEqual(answer, { owner: 'sai', armour: false, shield: true, armourItem: null, shieldItem: 'Oak Shield' });
});

test('soundIn finds the first piece at the slot that is Worn or better', () => {
    const pieces = [{ slot: 'body', name: 'A', cond: 39 }, { slot: 'body', name: 'B', cond: 40 }];
    assert.equal(soundIn(pieces, 'body').name, 'B');
    assert.equal(soundIn(pieces, 'off-hand'), null);
});

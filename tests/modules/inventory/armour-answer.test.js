// `inventory.armour` (H26, no slots): armour is one sound piece of the reader's Equipment whose name reads as armour, a shield one named a
// shield or buckler, whatever slot an older chat stored; a companion's are their keepsakes by name; Worn or better counts, torn and broken do not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armourAnswer, soundIn } from '../../../modules/inventory/armour-answer.js';
import { gearRoleOf } from '../../../modules/inventory/gear-role.js';

const defs = {
    mail: { id: 'mail', name: 'Mail Shirt', kind: 'equipment', slot: 'body', rarity: 'uncommon' },
    shield: { id: 'shield', name: 'Oak Shield', kind: 'equipment', slot: 'off-hand', rarity: 'common' },
    leather: { id: 'leather', name: 'Boiled leather armour', kind: 'goods' },
    robe: { id: 'robe', name: 'Traveller\'s robe', kind: 'equipment', slot: 'body' },
    clothes: { id: 'clothes', name: 'Worn Linen Clothes', kind: 'goods' },
};
const worn = (id, def, place) => ({ id, def, qty: 1, owner: 'party', equipped: place, note: '' });
const stateWith = (...stacks) => ({ domains: { inventory: { defs, stacks: Object.fromEntries(stacks.map(stack => [stack.id, stack])) } } });
const condOf = stack => ({ shield: 30 }[stack.id] ?? 100);

test('a sound piece named as armour is armour; an older chat\'s body slot is not read', () => {
    assert.deepEqual(armourAnswer(stateWith(worn('mail', 'mail', 'body')), {}, { condOf }), { owner: 'party', armour: true, shield: false, armourItem: 'Mail Shirt', shieldItem: null });
    assert.equal(armourAnswer(stateWith(worn('robe', 'robe', 'body')), {}, { condOf }).armour, false, 'a robe at the body place is no armour');
    assert.equal(armourAnswer(stateWith(worn('leather', 'leather', 'worn')), {}, { condOf }).armourItem, 'Boiled leather armour', 'goods worn with no slot');
});

test('armour never stacks: two pieces are one armour, the first sound one in stack order', () => {
    const answer = armourAnswer(stateWith(worn('mail', 'mail', 'body'), worn('leather', 'leather', 'worn'), worn('clothes', 'clothes', 'worn')), {}, { condOf });
    assert.deepEqual([answer.armour, answer.armourItem], [true, 'Boiled leather armour']);
    assert.equal(typeof answer.armour, 'boolean', 'a yes or no: one wound step at most');
});

test('a torn shield is no shield, and a sound one is', () => {
    assert.equal(armourAnswer(stateWith(worn('shield', 'shield', 'off-hand')), {}, { condOf }).shield, false);
    assert.equal(armourAnswer(stateWith(worn('shield', 'shield', 'worn')), {}, { condOf: () => 90 }).shield, true);
});

test('nothing worn, or only clothes: no armour and no shield', () => {
    assert.deepEqual(armourAnswer(stateWith(), {}, { condOf }), { owner: 'party', armour: false, shield: false, armourItem: null, shieldItem: null });
    assert.equal(armourAnswer(stateWith(worn('clothes', 'clothes', 'worn')), {}, { condOf }).armour, false);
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

test('soundIn finds the first piece named for the role that is Worn or better', () => {
    const pieces = [{ name: 'Chain shirt', cond: 39 }, { name: 'Brigandine', cond: 40 }];
    assert.equal(soundIn(pieces, 'armour').name, 'Brigandine');
    assert.equal(soundIn(pieces, 'shield'), null);
});

test('the armour words: whole words, a garment after chain, scale or leather; a shield is never armour', () => {
    for (const name of ['Boiled leather armour', 'Leather armor', 'Mail shirt', 'Chainmail', 'Steel breastplate', 'Gambeson', 'Hauberk', 'Brigandine', 'Cuirass', 'Chain shirt', 'Scale coat', 'Leather jerkin', 'Full plate']) {
        assert.equal(gearRoleOf(name), 'armour', name);
    }
    for (const name of ['Iron chain', 'Leather pack', 'Worn Linen Clothes', 'Skinning knife', 'Mailbag strap', 'Scale weights']) assert.equal(gearRoleOf(name), null, name);
    for (const name of ['Oak Shield', 'Iron buckler', 'Shield of mail']) assert.equal(gearRoleOf(name), 'shield', name);
});

test('armour words count only for the thing itself: polish, a dinner plate and a shield strap are not armour; studded leather is', () => {
    for (const name of ['Studded leather', 'Hardened leather', 'Half plate', 'Plate harness', 'Coat of plates', 'Suit of plate', 'Armour of the dawn', 'Chain mail', 'Armoured coat']) {
        assert.equal(gearRoleOf(name), 'armour', name);
    }
    for (const name of ['Armour polish', 'Pewter plate', 'Plate of stew', 'Mail pouch', 'Leather', 'Tanned leather', 'Shield strap', 'Armor oil']) {
        assert.equal(gearRoleOf(name), null, name);
    }
});

test('words after the thing describe it: a bracket, a comma or "with" after armour or a shield keeps it one; plate alone is armour', () => {
    for (const name of ['Leather armour (patched)', 'Chain mail (dented)', 'Mail shirt - rusted', 'Plate', 'Boiled leather armour with the river-clan sigil']) {
        assert.equal(gearRoleOf(name), 'armour', name);
    }
    for (const name of ['Shield (dented)', 'Old shield, cracked', 'Shield with a boss']) assert.equal(gearRoleOf(name), 'shield', name);
    for (const name of ['Cloak (of the night)', 'Armour polish (half a tin)', 'Pewter plate, chipped']) assert.equal(gearRoleOf(name), null, name);
});

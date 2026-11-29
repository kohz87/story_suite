// A format 4 world cast entry's `gear`: up to six of the pack's own equipment, one to a slot (two accessories); a bad list refuses that person alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePack } from '../../packs/validate.js';

const piece = (name, slot, extra = {}) => ({ name, kind: 'equipment', slot, ...extra });
const ITEMS = [piece('Axe', 'weapon'), piece('Sword', 'weapon'), piece('Ring', 'accessory'), piece('Band', 'accessory'), piece('Pin', 'accessory'), piece('Boots', 'feet'),
    piece('Coat', 'body'), piece('Cap', 'head'), piece('Cape', 'cloak'), piece('Shield', 'off-hand'), { name: 'Rope' }, piece('Banner', 'back')];
const run = gear => validatePack({ id: 'w', format: 4, kind: 'world', version: '1.0.0', requires: { suite: '^0.1' }, content: { items: ITEMS, cast: [{ kind: 'companion', id: 'a', name: 'A', gear }, { kind: 'figure', id: 'b', name: 'B' }] } });

test('gear is kept as the pack\'s item ids, by slug or name, two accessories allowed', () => {
    const result = run(['axe', 'Ring', 'band', 'Boots']);
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.deepEqual(result.pack.content.cast[0].gear, ['pack.w/axe', 'pack.w/ring', 'pack.w/band', 'pack.w/boots']);
    assert.equal('gear' in result.pack.content.cast[1], false);
});

test('a bad gear list refuses that person alone and says why', () => {
    for (const [gear, why] of [[[], /1 to 6/], ['axe', /1 to 6/], [['axe', 'ring', 'band', 'boots', 'coat', 'cap', 'cape'], /1 to 6/], [['Hammer'], /no item of this pack/], [['pack.other/axe'], /no item of this pack/],
        [['rope'], /equipment with a gear slot/], [['banner'], /equipment with a gear slot/], [['axe', 'axe'], /twice/], [['axe', 'sword'], /weapon slot/], [['ring', 'band', 'pin'], /accessory slot/]]) {
        const result = run(gear);
        assert.equal(result.ok, true, 'the pack still installs');
        assert.deepEqual(result.pack.content.cast.map(person => person.id), ['b'], JSON.stringify(gear));
        assert.ok(result.warnings.some(line => why.test(String(line.message ?? line))), `${JSON.stringify(gear)}: ${JSON.stringify(result.warnings)}`);
    }
});

// The 0.1.8 → current pack shape transform used by age-parity.test.js: only Torka's intended differences, nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { toCurrentPackShape } from './helpers/age-parity-shape.js';

const TORKA = {
    id: 'npc_torka', name: 'Torka', age: '20', level: 6,
    abilities: [{ name: 'Berserker Rush', description: 'A roaring charge.' }, { name: 'Maul Swing', description: 'A wide swing.' }],
    keepsakes: [{ name: 'Huge Spiked Iron Maul', description: 'Torka\'s huge spiked iron weapon.' }, { name: 'Fang Charm', description: 'A charm.' }],
};
const MARTA = { id: 'npc_marta', name: 'Marta', age: '12', level: 4, abilities: [], keepsakes: [{ name: 'Huge Spiked Iron Maul', description: 'A clerk\'s pen.' }] };

test('Torka\'s record gets the current pack shape: no level, ranks and costs on her abilities, the rarity word on her keepsake', () => {
    const [now] = toCurrentPackShape([TORKA]);
    assert.equal(Object.hasOwn(now, 'level'), false, 'the retired Level is gone');
    assert.deepEqual(now.abilities, [
        { name: 'Berserker Rush', description: 'A roaring charge.', rank: 3, cost: 'straining' },
        { name: 'Maul Swing', description: 'A wide swing.', rank: 3 },
    ]);
    assert.deepEqual(now.keepsakes, [
        { name: 'Huge Spiked Iron Maul', description: 'Torka\'s huge spiked iron weapon, uncommon' },
        { name: 'Fang Charm', description: 'A charm.' },
    ]);
});

test('other records are kept exactly, Level included; the input is not changed', () => {
    const before = structuredClone([TORKA, MARTA]);
    const out = toCurrentPackShape([TORKA, MARTA]);
    assert.deepEqual(out[1], MARTA, 'Marta\'s record is the same, down to a keepsake named like Torka\'s');
    assert.deepEqual([TORKA, MARTA], before, 'the input is not changed');
});

test('a difference in age or in any other field still shows, so the transform cannot hide a real change', () => {
    const expected = toCurrentPackShape([TORKA]);
    assert.notDeepEqual(toCurrentPackShape([{ ...TORKA, age: '21' }]), expected);
    assert.notDeepEqual(toCurrentPackShape([{ ...TORKA, abilities: [TORKA.abilities[1], TORKA.abilities[0]] }]), expected);
});

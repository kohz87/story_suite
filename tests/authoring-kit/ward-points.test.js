// The kit checker's note on wards that lie on their town's own point: one for the pack, never an error, none for a dungeon's layers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPack } from '../../authoring-kit/check.mjs';

const place = (name, kind, x, y) => ({ name, region: 'vale', kind, x, y });
const check = places => checkPack({
    id: 'wards', format: 4, kind: 'world', version: '0.1.0', name: 'Wards', requires: { suite: '^0.1' },
    content: { regions: [{ id: 'vale', name: 'Vale' }], placeKinds: { district: 'site', dungeon: 'none' }, places },
});
const noted = result => result.notes.filter(note => /town's own point/.test(note));

test('a ward on its town\'s own point is noted and the pack still loads; one a little apart is not', () => {
    const result = check([place('Dell', 'city', 4, 5), place('Dell / Mill', 'district', 4, 5), place('Dell / Quay', 'district', 4, 4.948)]);
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(noted(result).length, 1);
    assert.match(noted(result)[0], /^1 ward lies .*"Dell \/ Mill"\./);
    assert.deepEqual(noted(check([place('Dell', 'city', 4, 5), place('Dell / Quay', 'district', 4, 4.948)])), []);
});

test('many wards make one note that names four and counts the rest', () => {
    const wards = Array.from({ length: 30 }, (_, n) => place(`Dell / Ward ${n + 1}`, 'district', 4, 5));
    const [only, ...others] = noted(check([place('Dell', 'city', 4, 5), ...wards]));
    assert.deepEqual(others, []);
    assert.match(only, /^30 wards lie .*"Dell \/ Ward 4" and 26 more\./);
});

test('the layers of a dungeon and a place whose town the pack lacks are not noted', () => {
    assert.deepEqual(noted(check([place('Pit', 'dungeon', 1, 1), place('Pit / First Band', 'dungeon', 1, 1), place('Gone / Mill', 'district', 1, 1)])), []);
});

// The free-form Bag category path (H17): parsing what the reader types (levels, blanks, the three-level cap, the level length) and the text back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBagPath, pathText, BAG_PATH_DEPTH } from '../../../modules/inventory/bag-path.js';

test('a path is its levels, with blank levels dropped and spaces collapsed', () => {
    assert.equal(BAG_PATH_DEPTH, 3);
    assert.deepEqual(parseBagPath('Gear / Weapons / Bows'), { ok: true, path: ['Gear', 'Weapons', 'Bows'] });
    assert.deepEqual(parseBagPath('  Gear  //  /  Bows  '), { ok: true, path: ['Gear', 'Bows'] });
    assert.deepEqual(parseBagPath('Gear/Bows'), { ok: true, path: ['Gear', 'Bows'] });
    assert.deepEqual(parseBagPath(''), { ok: true, path: [] });
    assert.deepEqual(parseBagPath('   '), { ok: true, path: [] });
    assert.deepEqual(parseBagPath(undefined), { ok: true, path: [] });
});

test('more than three levels is refused, and says the rule', () => {
    const result = parseBagPath('A / B / C / D');
    assert.equal(result.ok, false);
    assert.match(result.reason, /up to 3 levels/);
    assert.deepEqual(parseBagPath('A / B / C'), { ok: true, path: ['A', 'B', 'C'] });
});

test('a level of more than 40 characters is refused; 40 is allowed', () => {
    const forty = 'x'.repeat(40);
    assert.deepEqual(parseBagPath(forty), { ok: true, path: [forty] });
    const result = parseBagPath(`${forty}x`);
    assert.equal(result.ok, false);
    assert.match(result.reason, /1 to 40 characters/);
});

test('the text of a path joins its levels with " / "; an empty path is blank', () => {
    assert.equal(pathText(['Gear', 'Weapons', 'Bows']), 'Gear / Weapons / Bows');
    assert.equal(pathText([]), '');
    assert.equal(pathText(undefined), '');
    assert.deepEqual(parseBagPath(pathText(['Gear', 'Bows'])).path, ['Gear', 'Bows']);
});

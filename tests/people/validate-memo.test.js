// validatePeople remembers the frozen branches it found sound (a replay looks through only what a step changed): its answers must
// stay those of a fresh walk, for frozen and unfrozen slices, for a record shared between slices and for a branch met deeper than before
// (the 40-level cut). Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePeople } from '../../modules/people/domain/validate.js';

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const fresh = value => validatePeople(structuredClone(value));
const slice = npcs => ({ v: 1, order: Object.keys(npcs), npcs });
// (what is checked lies under a field a person has, memories, so only the walk under test speaks)
const person = (name, extra = {}) => ({ id: `npc_${name}`, name, aliases: [], memories: [extra] });

test('a record shared by two frozen slices is judged the same as a fresh copy, image bytes and non-JSON included', () => {
    const pell = freeze(person('pell', { notes: [{ text: 'quiet' }] }));
    const a = freeze(slice({ npc_pell: pell }));
    assert.deepEqual(validatePeople(a), fresh(a));
    const corr = person('corr', { portrait: 'data:image/png;base64,AAAA' });
    const b = freeze(slice({ npc_pell: pell, npc_corr: corr }));
    assert.deepEqual(validatePeople(b), fresh(b));
    assert.ok(validatePeople(b).some(error => /image bytes/.test(error)));
    const c = freeze(slice({ npc_pell: pell, npc_corr: person('corr', { dataUrl: 'x' }) }));
    assert.ok(validatePeople(c).some(error => /image bytes/.test(error)));
    const d = slice({ npc_pell: pell, npc_corr: person('corr', { at: new Date(0) }) });
    assert.ok(validatePeople(d).some(error => /plain JSON/.test(error)));
    assert.deepEqual(validatePeople(freeze(slice({ npc_pell: pell }))), []);
});

test('a frozen branch remembered near the top still meets the depth cut when it is met deeper', () => {
    let deep = { leaf: 'data:image/png;base64,AA' };
    for (let i = 0; i < 30; i++) deep = { inner: deep };
    freeze(deep);
    const shallow = freeze(slice({ npc_pell: person('pell', { deep }) }));
    assert.deepEqual(validatePeople(shallow), fresh(shallow));
    let wrapped = deep;
    for (let i = 0; i < 12; i++) wrapped = { inner: wrapped };
    const deeper = freeze(slice({ npc_pell: person('pell', { deep: wrapped }) }));
    assert.deepEqual(validatePeople(deeper), fresh(deeper));
    let clean = { leaf: 'plain' };
    for (let i = 0; i < 30; i++) clean = { inner: clean };
    freeze(clean);
    const first = freeze(slice({ npc_pell: person('pell', { clean }) }));
    assert.deepEqual(validatePeople(first), []);
    let cleanDeeper = clean;
    for (let i = 0; i < 12; i++) cleanDeeper = { inner: cleanDeeper };
    const second = freeze(slice({ npc_pell: person('pell', { clean: cleanDeeper }) }));
    assert.deepEqual(validatePeople(second), fresh(second));
    assert.ok(validatePeople(second).some(error => /plain JSON/.test(error)));
});

test('a list with holes reads as some() and every() read it: holes passed over, frozen or not', () => {
    const IMAGES = 'The people domain holds image bytes (a data URL); portraits are kept as files.';
    for (const frozen of [false, true]) {
        const holes = ['a'];
        holes[3] = 'data:image/png;base64,AA';
        const plainHoles = [];
        plainHoles[2] = 'b';
        const one = { v: 1, order: [], npcs: {}, candidates: holes };
        const two = { v: 1, order: [], npcs: {}, candidates: plainHoles };
        assert.deepEqual(validatePeople(frozen ? freeze(one) : one), [IMAGES]);
        assert.deepEqual(validatePeople(frozen ? freeze(two) : two), []);
    }
});

test('random slices: the remembered walk and a fresh walk agree', () => {
    let seed = 7;
    const rand = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const pick = () => [() => 'text', () => 'data:image/gif;base64,R0', () => 3, () => Infinity, () => null, () => true, () => [rand(9)], () => ({ dataUrl: rand(2) ? '' : 'x' })][rand(8)]();
    const pool = Array.from({ length: 12 }, (_, i) => freeze(person(`p${i}`, { note: pick(), list: [pick(), { more: pick() }] })));
    for (let round = 0; round < 200; round++) {
        const npcs = {};
        for (let i = 0; i < 4; i++) { const record = pool[rand(pool.length)]; npcs[record.id] = record; }
        const value = slice(npcs);
        if (rand(2)) freeze(value);
        assert.deepEqual(validatePeople(value), fresh(value));
    }
});

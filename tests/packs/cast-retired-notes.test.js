// noteRetiredCastFields: a cast entry's retired `level` and `join` are noted as not used any more, never refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RETIRED_CAST_KEYS, noteRetiredCastFields } from '../../packs/validate/world-pack-parts/cast-retired.js';

function notes(record, path = 'content.cast[2]') {
    const warnings = [];
    noteRetiredCastFields(record, path, (code, where, message) => warnings.push({ code, where, message }));
    return warnings;
}

test('the retired keys are level and join', () => {
    assert.deepEqual([...RETIRED_CAST_KEYS], ['level', 'join']);
});

test('a cast entry with level and join gets one warning per field, at its path, and nothing is refused', () => {
    const warnings = notes({ kind: 'companion', id: 'fenna', name: 'Fenna', level: 4, join: 'once You' });
    assert.deepEqual(warnings.map(warning => warning.where), ['content.cast[2].level', 'content.cast[2].join']);
    assert.ok(warnings.every(warning => warning.code === 'RETIRED_FIELD'));
    assert.ok(warnings.every(warning => /"(level|join)" is not used any more and is ignored\./.test(warning.message)), JSON.stringify(warnings));
});

test('a value of any kind counts, even a bad one: the field is ignored either way', () => {
    assert.equal(notes({ level: 'high' }).length, 1);
    assert.equal(notes({ join: null }).length, 1);
});

test('an entry without the retired fields gets no note; other fields are not touched', () => {
    assert.deepEqual(notes({ kind: 'figure', id: 'orrin', name: 'Orrin', abilities: [] }), []);
    assert.deepEqual(notes({ kind: 'figure', id: 'orrin', name: 'Orrin', levelUp: 2 }), [], 'only the exact key');
});

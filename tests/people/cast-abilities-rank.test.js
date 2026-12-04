// A pack's abilities with a rank and a strain cost, carried onto the NPC State record when the person is first met. Plain abilities stay plain.
// The last test runs the pack check first (checkWorldCast), so it needs the check to keep the rank and the cost (cast-world.js → cast-abilities.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWorldCast } from '../../packs/validate/world-pack-parts/cast-world.js';
import { createNpcRecord, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { applyCastEntry, normalizeCast, normalizeEntry } from '../../modules/people/dossier/cast-dossier.js';

const ENTRY = Object.freeze({
    kind: 'companion',
    id: 'cass',
    name: 'Cass',
    role: 'Desk clerk',
    abilities: [
        { name: 'Sleeve-Knife', description: 'a short blade up the sleeve', rank: 'Apprentice', cost: 'straining' },
        { name: 'Ledger reading', description: 'tallies a column in her head', rank: 'Expert' },
        { name: 'Swimming', description: 'rivers and cold water' },
    ],
    keepsakes: [{ name: 'Ash bow', description: 'an ash bow — uncommon' }],
});

const KNIFE = { name: 'Sleeve-Knife', description: 'a short blade up the sleeve', rank: 1, cost: 'straining' };
const LEDGER = { name: 'Ledger reading', description: 'tallies a column in her head', rank: 3 };
const SWIM = { name: 'Swimming', description: 'rivers and cold water' };

test('the entry keeps each ability\'s rank position and strain cost; a plain ability has neither key', () => {
    const entry = normalizeEntry(ENTRY);
    assert.deepEqual(entry.abilities, [KNIFE, LEDGER, SWIM]);
    assert.equal(Object.hasOwn(entry.abilities[2], 'rank'), false);
    assert.equal(Object.hasOwn(entry.abilities[2], 'cost'), false);
    assert.deepEqual(entry.keepsakes, [{ name: 'Ash bow', description: 'an ash bow — uncommon' }], 'keepsakes carry no rank');
});

test('when the person is first met, the record has the ranks and costs; a read of it keeps them', () => {
    const [person] = normalizeCast([{ key: 'ersveil:cass', pack: 'ersveil', id: 'cass', name: 'Cass', met: { on: '', where: 'The counter' }, entry: structuredClone(ENTRY) }]);
    const npc = applyCastEntry(createNpcRecord('Cass', []), person, { packName: 'Ersveil' });
    assert.deepEqual(npc.abilities, [KNIFE, LEDGER, SWIM]);
    assert.deepEqual(normalizeNpcRecord(npc).abilities, [KNIFE, LEDGER, SWIM], 'a later normalize reads the same');
    const retired = normalizeCast([{ key: 'ersveil:cass', pack: 'ersveil', id: 'cass', name: 'Cass', met: { on: '', where: '' }, entry: { ...structuredClone(ENTRY), level: 9, join: 'Early.' } }]);
    const old = applyCastEntry(createNpcRecord('Cass', []), retired[0], {});
    assert.equal(Object.hasOwn(old.castFrom ?? {}, 'join'), false, 'a retired join is not kept');
    assert.ok(old.level == null || old.level === '', 'a retired level is not applied');
});

test('the pack check keeps the rank and cost, and the met record gets them', () => {
    const warnings = [];
    const [record] = checkWorldCast([structuredClone(ENTRY), { kind: 'figure', id: 'orrin', name: 'Orrin' }], 'ersveil', () => {}, (code, path, message) => warnings.push({ path, message }), true);
    assert.equal(record.id, 'cass', JSON.stringify(warnings));
    assert.deepEqual(record.abilities, [KNIFE, LEDGER, SWIM]);
    const [person] = normalizeCast([{ key: 'ersveil:cass', pack: 'ersveil', id: 'cass', name: 'Cass', met: { on: '', where: '' }, entry: record }]);
    assert.deepEqual(applyCastEntry(createNpcRecord('Cass', []), person).abilities, [KNIFE, LEDGER, SWIM]);
});

// The resistance of a feeling follows its milestone gates (rule mark `gateBands`): deeper is harder, a bigger moment back toward 0 counts for more, on both sides of 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { applyRelationshipDelta } from '../../modules/people/core/core-mechanics.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const caps = { ordinary: 1, meaningful: 2, major: 3, extreme: 6 };
const move = (value, impact, delta, share = 1) => applyRelationshipDelta({ trust: value, affection: 0, desire: 0, tension: 0 }, { trust: delta }, impact, caps, undefined, [], share, true).evidenceDelta.trust;
const bond = s => s.host.head().domains.people.bonds.npcs.npc_oren;
const at = trust => { const records = dossiers(); records.npc_oren.relationship.trust = trust; return records; };

test('deepening: 1, 0.75, 0.5, 0.25, the band changing past its gate, the same below 0', () => {
    for (const [value, part] of [[0, 1], [10, 1], [25, 1], [26, 0.75], [50, 0.75], [51, 0.5], [75, 0.5], [76, 0.25], [95, 0.25]]) {
        assert.equal(move(value, 'ordinary', 1), part, String(value));
        assert.equal(move(-value, 'ordinary', -1), -part, String(-value));
    }
    assert.equal(move(80, 'extreme', 6), 1.5);
});

test('back toward 0: a small moment counts whole, a bigger one 1, 1.25, 1.5, 1.75', () => {
    for (const [value, part] of [[20, 1], [40, 1.25], [60, 1.5], [80, 1.75]]) {
        assert.equal(move(value, 'ordinary', -1), -1);
        assert.equal(move(value, 'major', -3), -3 * part);
        assert.equal(move(-value, 'meaningful', 2), 2 * part);
    }
    assert.ok(Math.abs(move(80, 'ordinary', 1, 0.2) - 0.05) < 1e-9, 'the fifth of a used-up day is taken after the resistance');
});

test('a story line uses the bands, an older reply the old steps; replay equals live', async () => {
    const line = '~ npc Oren | trust: -3 | impact: major';
    const s = await suite({ records: at(80) });
    await s.setDay(1);
    const index = await s.say([line]);
    assert.deepEqual([bond(s).meters.trust, bond(s).progress.trust], [75, -0.25]);
    const live = JSON.stringify(s.host.head().domains.people);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains.people), live);
    assert.equal((await s.host.sdk.reread(index)).ok, true);
    assert.deepEqual([bond(s).meters.trust, bond(s).progress.trust], [75, -0.25]);
    const old = await suite({ records: at(80) });
    await old.setDay(1);
    const restore = unmarked(old.host, 'gateBands');
    await old.say([line]);
    restore();
    assert.equal(bond(old).meters.trust, 78, '3 at 0.8 is 2.4');
});

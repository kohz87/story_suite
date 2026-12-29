// A story line's moment on a day whose allowance is used up still counts a fifth, as part-points (rule mark `dayRest`), after the resistance of a deep value.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { applyRelationshipDelta } from '../../modules/people/core/core-mechanics.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const bond = s => s.host.head().domains.people.bonds.npcs.npc_oren;
const same = (s, why) => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, why); };
const LINE = '~ npc Oren | trust: +1';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} is ${b}`);

test('three ordinary moments count in full, the next five add up to one more point', async () => {
    const s = await suite();
    await s.setDay(1);
    for (let n = 0; n < 3; n += 1) await s.say([LINE]);
    assert.equal(bond(s).meters.trust, 3);
    const at = await s.say([LINE]);
    assert.equal(bond(s).meters.trust, 3);
    near(bond(s).progress.trust, 0.2);
    const cardOf = () => s.host.sdk.query('reply.changes').lines.filter(line => line.line.startsWith('Oren')).map(line => [line.line, line.detail, line.held === true]);
    assert.deepEqual(cardOf(), [['Oren: trust +0.2 (0.2 saved towards the next point)', '3 full moments used today', false]]);
    assert.match(JSON.stringify(s.host.store.receipts()), /Oren: nothing changed \(today's ordinary is used on [^)]*; it counts 20%\)/);
    const live = JSON.stringify(bond(s).progress);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(bond(s).progress), live, 'a Re-read counts it once');
    for (let n = 0; n < 5; n += 1) await s.say([LINE]);
    assert.equal(bond(s).meters.trust, 4);
    assert.match(cardOf()[0][0], /^Oren: trust \+0\.2 \(0\.2 saved/, 'the sixth part starts the next point');
    same(s, 'rebuild');
});

test('the resistance of a deep value still applies to the fifth, and a fifth opens no milestone gate', () => {
    const at = (trust, impact, delta, share) => applyRelationshipDelta({ trust, affection: 0, desire: 0, tension: 0 }, { trust: delta }, impact, undefined, undefined, [], share);
    const full = at(60, 'major', 3, 1).evidenceDelta.trust;
    near(at(60, 'major', 3, 0.2).evidenceDelta.trust, full * 0.2);
    assert.ok(full < 3, 'a deep value resists');
    assert.ok(at(25, 'extreme', 6, 1).milestoneCrossings.length, 'a whole event opens the gate');
    const part = at(25, 'extreme', 6, 0.2);
    assert.deepEqual([part.relationship.trust, part.milestoneCrossings.length], [25, 0]);
});

test('an allowance of 0 still gives nothing, and neither does an older reply', async () => {
    const none = await suite({ allowance: { ordinary: 0, meaningful: 0, major: 0, extreme: 0 } });
    await none.setDay(1);
    await none.say([LINE]);
    assert.deepEqual([bond(none).meters.trust, bond(none).progress], [0, undefined]);
    const old = await suite();
    await old.setDay(1);
    const restore = unmarked(old.host, 'dayRest');
    for (let n = 0; n < 5; n += 1) await old.say([LINE]);
    restore();
    assert.deepEqual([bond(old).meters.trust, bond(old).progress], [3, undefined]);
    same(old, 'rebuild');
});

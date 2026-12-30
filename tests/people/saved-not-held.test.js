// A move that counted whole but shows another number than asked says what is saved, never "held at"; a checkpoint and a tier's cap still hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dossiers, suite } from './helpers/pacing-suite.js';

const start = async (relationship, progress, allowance = null) => {
    const records = dossiers();
    Object.assign(records.npc_oren.relationship, relationship);
    const s = await suite({ allowance, records });
    await s.setDay(1);
    if (progress) for (const line of progress) await s.say([line]);
    return s;
};
const card = s => s.host.sdk.query('reply.changes').lines.filter(row => row.line.startsWith('Oren')).map(row => [row.line, row.detail, row.held === true]);
const summary = s => JSON.stringify(s.host.store.receipts());

test('a deep feeling: the part left over is saved, up and down, and nothing reads as held', async () => {
    const s = await start({ tension: 30 });
    await s.say(['~ npc Oren | tension: +2 | impact: meaningful']);
    assert.deepEqual(card(s), [['Oren: tension 30 → 31', '0.5 saved towards the next point', false]]);
    assert.match(summary(s), /tension 30 → 31 \(0\.5 saved towards the next point\)/);
    const live = JSON.stringify([s.npc('Oren'), card(s)]);
    assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify([s.npc('Oren'), card(s)]), live, 'Re-read == live');
    s.host.store.rebuild();
    assert.equal(JSON.stringify([s.npc('Oren'), card(s)]), live, 'rebuild == live');
    await s.say(['~ npc Oren | tension: -1 | impact: ordinary']);
    assert.deepEqual(card(s), [['Oren: tension 31 → 31', '0.5 saved towards the next point', false]]);
});

test('a second meaningful moment of the day says it counted as ordinary and what is saved, not held; on a gate it says what opens it; replay == live', async () => {
    const s = await start({ trust: 46, affection: 29, tension: -8 }, null, { ordinary: 3, meaningful: 1, major: 1, extreme: 1 });
    const same = async () => { const live = JSON.stringify([s.npc('Oren'), card(s)]); assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true); assert.equal(JSON.stringify([s.npc('Oren'), card(s)]), live, 'Re-read'); s.host.store.rebuild(); assert.equal(JSON.stringify([s.npc('Oren'), card(s)]), live, 'rebuild'); };
    await s.say(['~ npc Oren | desire: +2 | impact: meaningful']);
    await s.say(['~ npc Oren | trust: +2 | affection: +2 | tension: -2 | impact: meaningful']);
    const less = 'another meaningful moment today, counted as ordinary';
    assert.deepEqual(card(s), [['Oren: trust 46 → 46', `${less} · 0.75 saved towards the next point`, false], ['Oren: affection 29 → 29', `${less} · 0.75 saved towards the next point`, false], ['Oren: tension -8 → -9', less, false]]);
    await same();
    const at = await start({ trust: 50, affection: -75 }, null, { ordinary: 3, meaningful: 1, major: 1, extreme: 1 });
    await at.say(['~ npc Oren | desire: +2 | impact: meaningful']);
    await at.say(['~ npc Oren | trust: +2 | affection: -2 | impact: meaningful']);
    assert.deepEqual(card(at), [['Oren: trust 50 → 50', 'at the 50 gate: needs a major moment to go further', true], ['Oren: affection -75 → -75', 'at the 75 gate: needs an extreme moment to go further', true]]);
    await at.setDay(2);
    await at.say(['~ npc Oren | trust: +3 | impact: major']);
    assert.ok(at.npc('Oren').meters.trust > 50, 'a major moment opens it');
});

test('a checkpoint and the cap of a tier still read as held', async () => {
    const s = await start({ trust: 25 });
    await s.say(['~ npc Oren | trust: +1 | impact: ordinary']);
    assert.deepEqual(card(s), [['Oren: trust 25 → 25', 'at the 25 gate: needs a meaningful moment to go further', true]]);
    await s.say(['~ npc Oren | affection: +9 | impact: ordinary']);
    assert.deepEqual(card(s), [['Oren: affection 0 → 1', 'held at 1', true]]);
});

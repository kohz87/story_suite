// A move that counted whole but shows another number than asked says what is saved, never "held at"; a checkpoint and a tier's cap still hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dossiers, suite } from './helpers/pacing-suite.js';

const start = async (relationship, progress) => {
    const records = dossiers();
    Object.assign(records.npc_oren.relationship, relationship);
    const s = await suite({ allowance: null, records });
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

test('a checkpoint and the cap of a tier still read as held', async () => {
    const s = await start({ trust: 25 });
    await s.say(['~ npc Oren | trust: +1 | impact: ordinary']);
    assert.deepEqual(card(s), [['Oren: trust 25 → 25', 'held at 25', true]]);
    await s.say(['~ npc Oren | affection: +9 | impact: ordinary']);
    assert.deepEqual(card(s), [['Oren: affection 0 → 1', 'held at 1', true]]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readySuite, RITE, VEIL } from './helpers/ready-suite.js';

// What becomes of an asked secret (modules/director/ready/settle.js, held.js), with the real NPC State deciding what a `~ reveal` line opens.
const ASK = { person: 'npc_oren', note: RITE };
const REVEAL = `~ reveal Oren | opened: ${RITE} | quote: "The story goes on"`;
const HELD = '~ held Oren | why: danger';
const same = (s, why) => { const live = JSON.stringify(s.host.head().domains); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains), live, why); };

test('told, held, missed; a reply with no change lines is no miss, though it holds the step from before it', async () => {
    const s = await readySuite({ asks: [ASK, ASK, ASK, ASK] });
    await s.say([]);
    assert.deepEqual(s.out(), [['oren', 1, null]]);
    await s.say(['~ npc Oren | trust: +1']);
    await s.say([HELD]);
    await s.say([REVEAL]);
    assert.deepEqual(s.out().map(row => row[2]), [null, 'missed', 'held:danger', 'told']);
    assert.deepEqual(s.told(), [RITE]);
    same(s, 'rebuild');
});

test('both lines: the reveal wins, in either order', async () => {
    for (const lines of [[HELD, REVEAL], [REVEAL, HELD]]) {
        const s = await readySuite({ asks: [ASK] });
        await s.say(lines);
        assert.deepEqual(s.out(), [['oren', 1, 'told']]);
    }
});

test('`~ held` is read only in a reply that was asked, about the person asked, with one of the four reasons', async () => {
    const s = await readySuite({ asks: [{ why: 'none' }, { person: 'npc_temiwa', note: VEIL }, ASK, ASK] });
    await s.say([HELD]);
    assert.deepEqual(s.out(), []);
    await s.say([HELD]);
    assert.deepEqual(s.out(), [['temiwa', 2, null]], 'Oren was not the one asked');
    await s.say(['~ held Oren | why: busy']);
    assert.equal(s.out().at(-1)[2], null);
    await s.say(['~ held oren | why: he is asleep']);
    assert.equal(s.out().at(-1)[2], 'held:asleep');
    await s.say([HELD]);
    assert.equal(s.out().length, 3, 'no request in this one, though the last reply had one');
    const mine = s.host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type.startsWith('director.ready') || typeof receipt.data?.held === 'string');
    assert.equal(mine.length >= 5 && mine.every(receipt => receipt.summary === '' && receipt.narrate === false), true, 'nothing a page or the narrator could be shown');
});

test('a Continue turns a miss into told, and never a telling back', async () => {
    const s = await readySuite({ asks: [ASK] });
    await s.say(['~ npc Oren | trust: +1']);
    assert.equal(s.out()[0][2], 'missed');
    await s.host.cont(` He looks up.\n\n<Changes>\n~ reveal Oren | opened: ${RITE} | quote: "He looks up"\n</Changes>`);
    assert.deepEqual(s.out(), [['oren', 1, 'told']]);
    await s.host.cont(' And then.\n\n<Changes>\n~ npc Oren | trust: +1\n</Changes>');
    assert.deepEqual(s.out(), [['oren', 1, 'told']]);
    same(s, 'rebuild');
});

test('a pack secret that came out unasked has a row of its own; a swipe and a Re-read work it out again', async () => {
    const s = await readySuite({ asks: [{ person: 'npc_temiwa', note: VEIL }, { person: 'npc_temiwa', note: VEIL }] });
    await s.say([REVEAL]);
    assert.deepEqual(s.out().sort(), [['oren', 1, 'told', 'own'], ['temiwa', 1, 'missed']]);
    const at = s.host.store.headIndex();
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.deepEqual(s.out().sort(), [['oren', 1, 'told', 'own'], ['temiwa', 1, 'missed']]);
    same(s, 'Re-read');
    await s.swipe(['~ held Sister Temiwa | why: aside']);
    assert.deepEqual(s.out(), [['temiwa', 1, 'held:aside']]);
    assert.deepEqual(s.told(), []);
    same(s, 'swipe');
});

test('switched off between the reply and a Re-read: the row and what became of it stay', async () => {
    const s = await readySuite({ asks: [ASK] });
    await s.say([REVEAL]);
    s.set('ready.on', false);
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.deepEqual(s.out(), [['oren', 1, 'told']]);
    same(s, 'Re-read while off');
});

test('a reply never asked has nothing settled, and a chat with the switch off stores no slice', async () => {
    const s = await readySuite({ asks: [], on: false });
    await s.say([REVEAL]);
    assert.deepEqual(s.told(), [RITE]);
    assert.equal(s.ready(), undefined);
});

test('the counts for Diagnostics: numbers alone, the scan\'s telling counted once as told; null while off', async () => {
    const TEMIWA = { person: 'npc_temiwa', note: VEIL };
    const s = await readySuite({ asks: [ASK, TEMIWA, ASK, TEMIWA] });
    const status = () => s.host.sdk.query('director.ready.status', {});
    assert.deepEqual(status(), { met: 2, ready: 2, asked: 0, told: 0, held: 0, missed: 0 });
    for (const lines of [['~ npc Oren | trust: +1'], ['~ held Temiwa | why: skipped'], ['~ npc Oren | trust: +1'], []]) await s.say(lines);
    assert.deepEqual(status(), { met: 2, ready: 2, asked: 4, told: 0, held: 1, missed: 2 });
    await s.host.sdk.command('npc.open', { name: 'Oren', open: [RITE], close: [] });
    assert.deepEqual(status(), { met: 2, ready: 1, asked: 4, told: 1, held: 1, missed: 1 });
    s.set('ready.on', false);
    assert.equal(status(), null);
});

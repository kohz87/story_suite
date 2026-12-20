// People's news on the real host: told by the world pulse, once, when they are here again or through someone tied to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';

const WORLD = /World this reply: [^\n]*/;
const line = s => WORLD.exec(s.tail())?.[0] ?? '';
const lives = line => /(now here, has been busy|has had word of)/.test(line);
const told = s => Object.keys(s.lv()?.told ?? {}).length;
const away = async (options = {}) => {
    const s = await livesSuite(options);
    await s.reply([], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    return s;
};
// The host's draws are seeded by its own ids, so the first of the next days which leaves Kest with such a row.
const until = async (s, hows) => {
    for (let i = 0; i < 60; i += 1) {
        await s.pass(1);
        assert.equal(lives(line(s)), false, 'nobody is told of while there is no tie');
        if (Object.values(s.lv().rows).some(row => row.person === 'npc_kest' && hows.includes(row.how))) return;
    }
    assert.fail('no such row');
};
const alone = () => folk([person('Kest', 'buy back the mill'), person('Oren', '')]);

test('told once on return; a swipe gives the same line; rebuild and Re-read equal live', async () => {
    const s = await away({ records: alone() });
    await until(s, ['headway', 'setback', 'done']);
    await s.reply([], ['Oren', 'Kest']);
    assert.equal(lives(line(s)), false, 'the reply they walk in on');
    await s.reply();
    const first = line(s);
    assert.match(first, /^World this reply: Kest, now here, has been busy since you last saw them\. Their goal, "buy back the mill", (has come closer|has met a setback|is reached)\. Show it in passing/);
    assert.equal(told(s), 1);
    const was = JSON.stringify(s.host.head().domains.lives);
    await s.swipe([]);
    assert.equal(line(s), first);
    assert.equal(JSON.stringify(s.host.head().domains.lives), was);
    assert.ok(s.same());
    s.set('lives.on', false);
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(s.host.head().domains.lives), was, 'a Re-read while off keeps what was told');
    s.set('lives.on', true);
    for (let i = 0; i < 6; i += 1) { await s.reply(); assert.equal(lives(line(s)), false, 'once'); }
    const { receipt } = s.host.store.receipts().find(item => item.receipt.data?.kind === 'PERSON_NEWS');
    assert.equal(receipt.data.shown, 'World this reply: News of someone you know');
    assert.deepEqual(s.problems(), []);
});

test('changed goal tells nothing; nor does someone left out since, nor a switch turned off', async () => {
    for (const [edit, on] of [[npcs => { npcs.npc_kest.goal = 'leave the valley'; }, true], [npcs => { npcs.npc_kest.leaveOut = true; }, true], [() => {}, false]]) {
        const s = await away({ records: alone() });
        await until(s, ['headway', 'setback', 'done']);
        await s.write({ edit, count: 0 });
        s.set('lives.on', on);
        await s.reply([], ['Oren', 'Kest']);
        for (let i = 0; i < 5; i += 1) { await s.reply(); assert.equal(lives(line(s)), false); }
        assert.equal(told(s), 0);
    }
});

test('word comes only through a tied person, of a setback or a goal reached, after three days', async () => {
    const s = await away({ records: alone() });
    await until(s, ['setback', 'done']);
    const { day } = Object.values(s.lv().rows).find(row => row.person === 'npc_kest');
    const graph = { version: 1, edges: [{ aId: 'npc_kest', bId: 'npc_oren', aToB: 'old friend', bToA: 'old friend' }], unresolved: [] };
    await s.write({ graph, count: 0 });
    assert.equal(s.host.sdk.query('people.ties', {}).length, 1);
    let heard = '';
    for (let i = 0; i < 12 && !heard; i += 1) {
        // (a reply that jumps a day has no pulse: two quiet ones after each)
        await (i % 3 ? s.reply() : s.pass(1));
        if (lives(line(s))) heard = line(s);
        else assert.equal(told(s), 0);
    }
    assert.match(heard, /^World this reply: Oren has had word of Kest, who is not here\. Kest's goal, "buy back the mill", (has met a setback|is reached)\. Oren mentions it in one line; Kest does not appear\./);
    assert.ok(Math.floor(s.minutes() / 1440) - day >= 3);
    assert.equal(told(s), 1);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

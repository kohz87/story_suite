// Time together on the road (NPC State): a companion who travelled with the reader through story weeks gains trust and affection,
// one each per week crossed (at most four a reply, never above 35), from the per-reply step sent with `together: 1` only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNpcSlice } from '../../modules/people/meters/npc-meters.js';
import { TOGETHER_CEILING, togetherWeeks, togetherStep } from '../../modules/people/meters/npc-meters-parts/together.js';
import { BUILT_IN_METERS } from '../../modules/people/meters/npc-meters-config-parts/built-in-meters.js';
import { moodSuite, recordOf, world, worldModule } from './relationship-pacing.helpers.js';

const blank = { trust: 0, affection: 0, desire: 0, tension: 0 };
const people = (wren = {}, pim = {}) => ({
    npc_wren: { id: 'npc_wren', name: 'Wren Tallow', aliases: [], present: true, memories: [], memoryStamps: {}, relationship: { ...blank, trust: 7, affection: 8, ...wren } },
    npc_pim: { id: 'npc_pim', name: 'Pim Ashby', aliases: [], present: true, memories: [], memoryStamps: {}, relationship: { ...blank, trust: 3, affection: 4, ...pim } },
});
// A stand-in for the away table (as away-mood-pull.test.js) and Story Director's `director.away`: one command sends someone away.
const awayModule = {
    id: 'zz-away', name: 'Away',
    domains: { away: { initial: () => ({ away: {}, home: {} }) } },
    commands: { 'zz.away': (ctx, { name }) => { ctx.draft('away').away.aw_aaaaaaaa = { name, doing: 'scouting', since: 0, back: null, steps: [], rev: 1 }; return { summary: 'away' }; } },
    queries: { 'director.away': state => Object.values(state?.domains?.away?.away ?? {}).map(row => ({ name: row.name, away: { doing: row.doing, since: row.since } })) },
};
// Another module's step sent as an old chat recorded it: npc.tick with no rule value.
const oldTick = { id: 'zz-old', name: 'Old tick', commands: { 'zz.oldtick': ctx => { ctx.call('npc.tick', {}); return { summary: 'an old tick' }; } } };

const meters = (s, key = 'wren') => { const m = recordOf(s, key).meters; return [m.trust, m.affection]; };
const lastTick = s => s.host.store.receipts().map(item => item.receipt).filter(item => item.type === 'npc.tick').at(-1);
const bonds = s => JSON.stringify(s.host.head().domains.people?.bonds);

/** Both people get a record on day `day`; `party` (names) travel with the reader from the reply after it, which stores them as with you. */
async function start({ records = people(), party = ['Wren Tallow'], day = 1, modules = [], lines = false } = {}) {
    const s = await moodSuite({ records, modules: [worldModule, awayModule, oldTick, ...modules], lines });
    await s.setDay(day);
    await s.say(['~ npc Wren Tallow | tension: +1', '~ npc Pim Ashby | tension: +1']);
    await world(s, { party: party.map((name, at) => ({ id: Object.values(records).find(record => record.name === name)?.id ?? `p${at}`, name })) });
    await s.say([]);
    return s;
}

test('together: a companion over a 14-day skip gains trust +2 and affection +2; someone not travelling gains nothing', async () => {
    const s = await start();
    assert.equal(recordOf(s, 'wren').track?.party, 1);
    assert.deepEqual(meters(s), [7, 8]);
    const allowance = JSON.stringify(recordOf(s, 'wren').impactDay ?? null);
    await s.setDay(15);
    await s.say([]);
    assert.deepEqual(meters(s), [9, 10]);
    assert.equal(JSON.stringify(recordOf(s, 'wren').impactDay ?? null), allowance, 'the day\'s impact allowance is not spent');
    assert.deepEqual(meters(s, 'pim'), [3, 4], 'Pim was not with you');
    const tick = lastTick(s);
    assert.match(tick.summary, /Wren Tallow: trust 7 → 9, affection 8 → 10 \(time together on the road\)/);
    assert.deepEqual(tick.data.npcs.find(item => item.key === 'npc_wren').together, [{ meter: 'trust', before: 7, after: 9 }, { meter: 'affection', before: 8, after: 10 }]);
    assert.equal(tick.data.npcs.find(item => item.key === 'npc_pim')?.together, undefined);
    assert.equal(recordOf(s, 'wren').meters.desire, 0, 'desire never moves');
    assert.equal(recordOf(s, 'wren').meters.tension, 1, 'tension never moves');
    assert.deepEqual(validateNpcSlice(s.host.head().domains.people.bonds), []);
});

test('together: a 137-day skip counts at most four weeks', async () => {
    const s = await start();
    await s.setDay(138);
    await s.say([]);
    assert.deepEqual(meters(s), [11, 12]);
});

test('together: short ticks give +1 exactly at each week boundary crossed', async () => {
    const s = await start();
    const seen = [];
    for (const day of [4, 7, 10, 13, 16]) {
        await s.setDay(day);
        await s.say([]);
        seen.push(meters(s)[0]);
    }
    assert.deepEqual(seen, [7, 8, 8, 8, 9], 'days 7 and 14 are crossed at the replies of days 7 and 16');
});

test('together: someone who joins in the reply that ends a long skip gains nothing that reply, and counts from then on', async () => {
    const s = await start({ party: [] });
    await s.setDay(30);
    await world(s, { party: [{ id: 'p', name: 'Pim Ashby' }] });
    await s.say([]);
    assert.deepEqual(meters(s, 'pim'), [3, 4], 'not with you before this reply');
    assert.equal(recordOf(s, 'pim').track?.party, 1);
    await s.setDay(37);
    await s.say([]);
    assert.deepEqual(meters(s, 'pim'), [4, 5]);
});

test('together: someone who leaves the party before the reply that ends a long skip gains nothing', async () => {
    const s = await start();
    await s.setDay(30);
    await world(s, { party: [] });
    await s.say([]);
    assert.deepEqual(meters(s), [7, 8]);
});

test('together: away, dead and tense companions gain nothing', async () => {
    const s = await start({ party: ['Wren Tallow', 'Pim Ashby'], records: people({}, { tension: 49 }) });
    await s.setDay(15);
    await s.say(['~ npc Pim Ashby | tension: +1']);
    assert.deepEqual(meters(s, 'pim'), [3, 4], 'tension 50 or more: nothing');
    assert.deepEqual(meters(s), [9, 10]);
    const sent = await s.host.sdk.command('zz.away', { name: 'Wren Tallow' });
    assert.equal(sent.ok, true, JSON.stringify(sent));
    await s.setDay(29);
    await s.say([]);
    assert.deepEqual(meters(s), [9, 10], 'away: held');
    // Dead in the reply that ends the skip (the travelling list leaves the dead out; the tick also skips a dead owner), and after.
    const dead = await start({ lines: true });
    await dead.setDay(29);
    await dead.say(['~ npc Wren Tallow | died | how: fell at the ford']);
    assert.equal(dead.host.head().domains.people.npcs.npc_wren.lifeState, 'deceased');
    assert.deepEqual(meters(dead), [7, 8], 'the dead: nothing');
    await dead.setDay(57);
    await dead.say([]);
    assert.deepEqual(meters(dead), [7, 8], 'nor later');
});

test('together: never above 35 or a person\'s own ceiling, never lowered', async () => {
    const s = await start({ records: people({ trust: 34, affection: 40 }) });
    await s.setDay(29);
    await s.say([]);
    assert.deepEqual(meters(s), [TOGETHER_CEILING, 40]);
    const defs = BUILT_IN_METERS.map(def => ({ ...def, min: -100, max: 100, start: 0 }));
    const record = { name: 'Wren Tallow', meters: { trust: 20, affection: 33, desire: 0, tension: 0 } };
    assert.deepEqual(togetherStep(record, { weeks: 4, defs, limits: { trust: { ceiling: 22 } } }).changes, [{ meter: 'trust', before: 20, after: 22 }, { meter: 'affection', before: 33, after: 35 }]);
    assert.deepEqual(togetherStep(record, { weeks: 4, defs, limits: { trust: { ceiling: 10 } } }).changes.map(item => item.meter), ['affection'], 'a ceiling below never lowers');
    assert.deepEqual([togetherWeeks(6, 7), togetherWeeks(7, 13), togetherWeeks(0, 700), togetherWeeks(9, 3), togetherWeeks(undefined, 30)], [1, 0, 4, 0, 0]);
});

test('together: a tick sent with no rule value (an old recorded tick) gives no time-together growth', async () => {
    const s = await start();
    await s.setDay(15);
    const out = await s.host.sdk.command('zz.oldtick', {});
    assert.equal(out.ok, true, JSON.stringify(out));
    assert.equal(recordOf(s, 'wren').day, 15, 'the old tick ran and took the days');
    assert.deepEqual(meters(s), [7, 8]);
    await s.say([]);
    assert.deepEqual(meters(s), [7, 8], 'the days were taken: the next tick has none to count');
});

test('together: replay equals live through swipes, a Re-read, a middle delete, a rebuild and a cold reload', async t => {
    t.mock.method(console, 'warn', () => {});
    const s = await start({ party: ['Wren Tallow', 'Pim Ashby'] });
    const replies = [];
    for (const day of [4, 7, 10, 40, 43]) {   // weeks crossed: 0, 1, 0, 4 (capped from 4), 1
        await s.setDay(day);
        replies.push(await s.say([]));
        const once = meters(s);
        await s.swipe([]);
        assert.deepEqual(meters(s), once, `day ${day}: a swipe counts the weeks once`);
        const head = JSON.stringify(s.host.head());
        s.host.store.rebuild();
        assert.equal(JSON.stringify(s.host.head()), head, `day ${day}: rebuild equals live`);
    }
    assert.deepEqual(meters(s), [13, 14], 'one week, four for the long skip, one more');
    assert.deepEqual(meters(s, 'pim'), [9, 10]);
    const live = bonds(s);
    assert.equal((await s.host.sdk.reread(replies[3])).ok, true);
    assert.equal(bonds(s), live, 'a Re-read of the long-skip reply: the same');
    await s.host.st.loadChat(s.host.ctx.chat);
    await s.adapter.ticked();
    assert.equal(bonds(s), live, 'a cold reload: the same');
    await s.host.st.deleteMessage(replies[1]);
    await s.host.st.deleteMessage(replies[1] - 1);
    const after = JSON.stringify(s.host.head());
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head()), after, 'after a middle delete: rebuild equals live');
    assert.deepEqual(validateNpcSlice(s.host.head().domains.people.bonds), []);
});

test('together: a namesake left behind does not grow with the one travelling (the party is read by dossier id)', async () => {
    const s = await start();
    const renamed = await s.host.sdk.command('people.edit', { id: 'npc_pim', fields: { name: 'Wren Tallow' } });
    assert.equal(renamed.ok, true);
    await s.say([]);
    await s.setDay(15);
    await s.say([]);
    assert.deepEqual(meters(s), [9, 10], 'the one travelling grows');
    assert.deepEqual(meters(s, 'pim'), [3, 4], 'the namesake left behind does not');
});

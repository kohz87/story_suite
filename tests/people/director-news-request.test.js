// The Director asking for a piece of world news (modules/director/ready): the request as the narrator gets it, what proves it told, and what it leaves to others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newsSuite } from './helpers/news-suite.js';
import { RITE } from './helpers/ready-suite.js';

const BRIDGE = 'ev_bridge01';
const FALLS = 'A carter spits. "The Lantern bridge is gone, fell clean into the gorge."';
const told = (id = BRIDGE, quote = 'The Lantern bridge is gone') => `~ news ${id} | quote: "${quote}"`;
const TRUST = '~ npc Oren | trust: +1';
const KEEP = 'Keep them back in this reply.';

test('a request for news heard here, in the words agreed; someone present it names tells it; here today it happens', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.say([TRUST]);
    const you = s.host.ctx.name1;
    assert.ok(s.tail().includes([
        `[Director] In this reply, news reaches ${you}: The Lantern bridge falls into the gorge (Bluewatch). It is meant to come out now, so it is not put off: someone present or passing by says it in one or two lines in their own voice, the main fact clear and nothing explained. The moment: a lull, or a word, sound or sight that brings it up. What ${you} does about it is theirs to choose. If ${you} already heard this in an earlier reply, do not tell it again; add one small new detail and quote that. Then write: ~ news ${BRIDGE} | quote: "exact words from this reply that say what happened".`,
        `Wait only for: danger (an attack or chase under way or about to start), asleep (${you} is asleep or unconscious), skipped (the reply passes over the moment), aside (the message is out of character). If so, keep it out completely and write: ~ held news | why: danger. A busy or tense scene is no reason. Always write one of the two lines.`,
    ].join('\n')));
    assert.deepEqual(s.out(), [[BRIDGE, 1, 'missed']]);
    await s.happen('ev_will0001', { summary: 'Brother Oren is named in the old prior\'s will.', aka: [] });
    await s.say([TRUST]);
    assert.match(s.tail(), /news reaches \S+: Brother Oren is named in the old prior's will \(Bluewatch\)\. It is meant to come out now, so it is not put off: Oren says it in/);
    await s.happen('ev_fire0001', { summary: 'The granary of Highmark burns.', place: 'Highmark', daysAgo: 0 });
    for (let i = 0; i < 4; i += 1) await s.say([TRUST]);   // (two passed over: three replies' wait)
    assert.match(s.tail(), /\[Director\] In this reply, this happens here or has just happened: The granary of Highmark burns \(Highmark\)\. It is meant to come out now: \S+ notices it by sound, sight or someone's cry, in one or two lines/);
    assert.deepEqual(s.problems(), []);
    assert.ok(s.same());
});

test('news line without its request changes nothing', async () => {
    const s = await newsSuite({ news: false });
    await s.happen(BRIDGE);
    await s.tell(FALLS, [told(), '~ held news | why: danger']);
    assert.equal(s.ready(), undefined);
    const on = await newsSuite();
    await on.tell(FALLS, [told(), TRUST]);
    assert.equal(on.ready(), undefined, 'on, with nothing to ask for');
    await on.happen(BRIDGE);
    await on.happen('ev_bridge02', { daysAgo: 3 });
    await on.tell(FALLS, [told('ev_bridge02'), TRUST]);
    assert.deepEqual([on.marks(), on.out()], [{}, [[BRIDGE, 1, 'missed']]], 'another event than the one asked for');
});

test('quote from the user\'s message refused, and one that says nothing of the event; a real one is kept', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.tell('She shrugs.', [told(), TRUST], 'The Lantern bridge is gone, they say.');
    assert.deepEqual([s.marks(), s.out()], [{}, [[BRIDGE, 1, 'missed']]]);
    await s.host.swipe(`A carter spits and walks on.\n\n<Changes>\n${told(BRIDGE, 'A carter spits')}\n${TRUST}\n</Changes>`);
    assert.deepEqual(s.marks(), {});
    await s.host.swipe(`${FALLS}\n\n<Changes>\n${told()}\n</Changes>`);
    assert.deepEqual([s.marks(), s.out()], [{ [BRIDGE]: { s: 'told', turn: 1 } }, [[BRIDGE, 1, 'told']]]);
    assert.ok(s.same());
});

test('two misses drop it; a held one is asked again', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.say(['~ held news | why: danger']);
    await s.say([TRUST]);
    await s.say([TRUST]);
    assert.deepEqual([s.out(), s.marks()], [[[BRIDGE, 1, 'held:danger'], [BRIDGE, 2, 'missed'], [BRIDGE, 3, 'missed']], {}]);
    await s.say([TRUST]);
    assert.deepEqual([s.out().length, s.marks()], [3, { [BRIDGE]: { s: 'dropped', turn: 4 } }]);
    assert.doesNotMatch(s.tail(), /\[Director\]/);
    assert.ok(s.same());
});

test('told stays told after 60 more rows', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.tell(FALLS, [told()]);
    await s.say([]);
    await s.host.sdk.command('test.rows', { count: 60 });
    assert.deepEqual([s.rows().length <= 60, s.rows().some(row => row.event)], [true, false], 'its row has gone');
    for (let i = 0; i < 8; i += 1) { await s.say([]); assert.doesNotMatch(s.tail(), /\[Director\]/); }
    assert.equal(s.now().why, 'none');
    assert.deepEqual(s.marks(), { [BRIDGE]: { s: 'told', turn: 1 } });
});

test('here today, then secret, then other news; never a secret and news in one reply', async () => {
    const s = await newsSuite({ secrets: true });
    await s.happen(BRIDGE);
    await s.happen('ev_fire0001', { summary: 'The granary of Highmark burns.', place: 'Highmark', daysAgo: 0 });
    await s.say([]);
    assert.equal(s.tail().match(/\[Director\]/g).length, 1);
    assert.ok(s.tail().includes(KEEP), 'NPC State keeps every secret back');
    assert.deepEqual(s.adapter.eventWatch(Object.values(s.delta.records), { after: true }), [], 'and watches for none');
    await s.host.swipe(`Smoke: the granary is burning!\n\n<Changes>\n${told('ev_fire0001', 'the granary is burning')}\n</Changes>`);
    const asked = [];
    for (let i = 0; i < 7; i += 1) { await s.say([]); asked.push(s.now().why ?? s.out().at(-1)[0]); assert.ok((s.tail().match(/\[Director\]/g) ?? []).length <= 1); }
    assert.deepEqual(asked.slice(0, 4), ['wait', 'wait', 'wait', 'temiwa'], 'three replies after any telling, the secret first (Oren was asked in the first reply)');
    s.set('ready.on', false);
    for (let i = 0; i < 4; i += 1) await s.say([TRUST]);
    assert.equal(s.out().at(-1)[0], BRIDGE, 'the other news when no secret waits');
});

test('six replies between two tellings of news', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.happen('ev_bridge02', { daysAgo: 3 });
    await s.tell(FALLS, [told()]);
    const why = [];
    for (let i = 0; i < 7; i += 1) { await s.say([]); why.push(s.now().why ?? 'asked'); }
    assert.deepEqual(why, ['wait', 'wait', 'wait', 'none', 'none', 'none', 'asked']);
});

test('Continue turns a miss into told; after that the request does not come again', async () => {
    const s = await newsSuite();
    await s.happen(BRIDGE);
    await s.say([TRUST]);
    assert.deepEqual(s.out(), [[BRIDGE, 1, 'missed']]);
    await s.cont(` ${FALLS}\n\n<Changes>\n${told()}\n</Changes>`);
    assert.match(s.tail(), /news reaches/);
    assert.ok(s.tail().includes('This reply is being continued. If the news already came out above, do not repeat it; only write the line.'));
    assert.deepEqual([s.out(), s.marks()[BRIDGE].s], [[[BRIDGE, 1, 'told']], 'told']);
    await s.cont(' On.');
    assert.doesNotMatch(s.tail(), /\[Director\]/);
    assert.ok(s.same());
});

test('secrets off, news on: NPC State text as today; both off: every prompt byte for byte', async () => {
    const run = async options => {
        const s = await newsSuite({ settings: { 'pulse.mode': 'off' }, ...options });   // (the pulse rolls by the host's own seeds)
        await s.happen(BRIDGE);
        await s.say([TRUST]);
        await s.swipe([`~ reveal Oren | opened: ${RITE} | quote: "Another way"`]);
        await s.cont(' On.');
        return { s, prompts: s.host.st.promptLog.map(entry => [entry.key, entry.value]) };
    };
    const [without, off, on] = [await run({ news: false, part: false }), await run({ news: false }), await run({ news: true })];
    assert.deepEqual(off.prompts, without.prompts);
    assert.equal(off.s.ready(), undefined);
    const npc = ({ prompts }) => prompts.map(([key, value]) => [key, String(value ?? '').split('\n').filter(line => !/^(\[Director\]|Wait only for:|This reply is being)/.test(line)).join('\n')]);
    assert.deepEqual(npc(on), npc(without));
});

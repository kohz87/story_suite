// Everything the Director does by itself at once (secrets, world news, background lives, small signs, the pulse) in one small made-up story: whatever a reader
// does to it, the state is the one that writing it once gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { livesSuite } from './helpers/lives-suite.js';
import { RITE } from './helpers/ready-suite.js';
import { signsSuite } from './helpers/signs-suite.js';
import { steady } from './helpers/steady-random.js';

const BRIDGE = 'ev_bridge01';
const FALLS = 'A carter spits. "The Lantern bridge is gone, fell clean into the gorge."';
const TRUST = '~ npc Oren | trust: +1';
const live = host => JSON.stringify(host.head().domains);
const same = (s, why) => { const was = live(s.host); s.host.store.rebuild(); assert.equal(live(s.host), was, why); assert.deepEqual(s.problems(), [], why); };
const newest = s => s.host.ctx.chat.length - 1;
const kept = s => JSON.stringify([s.ready(), s.lv()]);
const plain = s => kept(s).replace(/rd_\w+/g, 'rd').replace(/sw_\w+/g, 'sw');

const everything = () => signsSuite({ base: livesSuite, news: true, lives: true, trust: { Oren: 12, 'Sister Temiwa': 0 }, oren: { goal: 'copy the old rite' }, temiwa: { goal: 'find her sister' } });

// A story in which each of them has happened: a secret told, news asked for, a draw, a sign, and word of someone here again.
async function lived() {
    const s = await everything();
    s.stand(['Oren', 'Temiwa']);
    await s.write();
    await s.tell('The story goes on.', [`~ reveal Oren | opened: ${RITE} | quote: "The story goes on"`]);
    await s.write();
    await s.happen(BRIDGE);
    await s.reply([TRUST], ['Oren']);
    await s.reply([TRUST]);
    for (let i = 0; i < 2; i += 1) { await s.pass(1); await s.reply([TRUST]); await s.reply([TRUST]); }
    await s.reply([TRUST], ['Oren', 'Temiwa']);
    for (let i = 0; i < 6; i += 1) await s.reply([TRUST]);
    const kinds = new Set(s.host.store.receipts().map(item => item.receipt.data?.kind));
    assert.ok(Object.values(s.ready().news).length + s.out().filter(([id]) => id === BRIDGE).length > 0, 'news');
    assert.ok(s.out().some(([, , out]) => out === 'told'), 'a secret');
    assert.ok(Object.keys(s.lv().rows).length && Object.keys(s.lv().told).length, 'a draw, and it was told');
    assert.ok(kinds.has('PERSON_NEWS') && kinds.has('SMALL_SIGN'), [...kinds].join());
    return s;
}

test('swipe, Continue, edit, Re-read equal live', () => steady(async () => {
    const s = await lived();
    same(s, 'the story as it was written');
    await s.happen('ev_tower001', { name: 'The long tower burns · June 1, 1200', summary: 'The long tower of Bluewatch burns.' });
    for (let i = 0; i < 5 && !s.now().row; i += 1) await s.reply([TRUST]);
    assert.ok(s.now().row, 'a reply with a request');
    const tail = s.tail();
    const before = plain(s);
    await s.swipe([TRUST]);
    assert.equal(s.tail(), tail, 'a swipe is asked the same');
    assert.equal(plain(s), before);
    same(s, 'swipe');
    await s.host.st.swipeTo(newest(s), 0);
    assert.equal(plain(s), before);
    same(s, 'swiped back');
    await s.cont(' A door bangs.');
    same(s, 'Continue');
    await s.host.st.editMessage(newest(s), `The story goes on.\n\n<Changes>\n~ time +1d\n</Changes>`);
    same(s, 'an edit that passes a day');
    const was = plain(s);
    for (const on of [true, false]) {
        for (const key of ['ready.on', 'ready.news', 'lives.on']) s.set(key, on);
        for (const at of [newest(s), newest(s) - 4]) assert.equal((await s.host.turn.reread(at)).ok, true);
        assert.equal(plain(s), was, `Re-read, switches ${on ? 'on' : 'off'}`);
        same(s, 'Re-read');
    }
}));

test('middle delete, rewind, branch and reload equal live, and the story goes on from each', () => steady(async () => {
    const s = await lived();
    const whole = structuredClone(s.host.ctx.chat);
    const was = live(s.host);
    await s.host.st.loadChat(structuredClone(whole));
    assert.equal(live(s.host), was, 'a reload');
    // Each reply deleted in turn from the same story, newest first.
    for (let at = whole.length - 3; at > 2; at -= 4) {
        await s.host.st.loadChat(structuredClone(whole));
        await s.host.st.deleteMessage(at);
        same(s, `message ${at} deleted`);
    }
    await s.reply([TRUST]);
    same(s, 'and one more reply');
    const half = whole.length - (whole.length % 2) - 11;
    await s.host.st.loadChat(structuredClone(whole.slice(0, half + 1)));
    const branch = live(s.host);
    same(s, 'a branch');
    await s.host.st.loadChat(structuredClone(whole));
    while (newest(s) > half) await s.host.st.deleteMessage(newest(s));
    assert.equal(live(s.host), branch, 'a rewind gives what the branch has');
    same(s, 'a rewind');
    await s.reply([TRUST], ['Oren']);
    await s.pass(1);
    same(s, 'and it goes on from there');
}));

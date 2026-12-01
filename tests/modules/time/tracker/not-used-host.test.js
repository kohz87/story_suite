// A time line on a whole host: what it did not use (a cut jump, a face that goes back, an unknown word, a stretch already counted)
// is on its receipt and in the reply's Changes (`reply.changes`) with a plain reason, a skip says how many days it moved, and all of it
// follows the reply through a swipe, a delete, a rebuild and a fresh load.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';

const START = '~ time June 30, 1200, 01:30 pm';
const reply = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const clock = host => host.sdk.query('director.time').text;
const receipts = (host, index = host.ctx.chat.length - 1) => (host.ctx.chat[index]?.extra?.storySuite?.receipts ?? []).filter(entry => entry.type === 'capture.time');
const unused = host => receipts(host).map(entry => entry.data.notUsed?.reason).filter(Boolean);
// The moved entries the reply's Changes shows.
const moved = host => cards(host).map(card => card.line).filter(line => line.startsWith('moved '));
const days = host => moved(host).map(line => Number(line.split(' ')[1]));
// The reply's time notices, without the line for the time it passed ("13:30 → 14:00 (+30 min)", time.replyLines).
const PASSED = /^\d\d:\d\d( |$)/;
const cards = (host, index = host.ctx.chat.length - 1) => (host.sdk.query('reply.changes', { index })?.lines ?? []).filter(card => !PASSED.test(card.line)).map(({ line, detail, applied }) => ({ line, detail, applied }));

async function newHost(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module] });
    t.after(() => host.close());
    host.settings.set('story-director', 'tracker.maxJump', 30);
    return host;
}
async function told(t, ...replies) {
    const host = await newHost(t);
    for (const lines of [[START], ...replies]) await host.send('Go.', reply(lines));
    return host;
}

// Replay == live == a fresh load of the same chat.
async function sameEverywhere(t, host) {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild != live');
    assert.deepEqual(host.store.problems(), []);
    const again = await newHost(t);
    await again.st.loadChat(structuredClone(host.ctx.chat));
    assert.deepEqual(again.store.problems(), [], 'a fresh load skips nothing');
    assert.equal(JSON.stringify(again.head().domains), JSON.stringify(host.head().domains), 'reload != live');
    for (let index = 0; index < host.ctx.chat.length; index++) {
        assert.deepEqual(receipts(again, index), receipts(host, index), `receipts of reply ${index}`);
    }
}

test('a jump cut to the longest jump says why, and how far the date moved', async t => {
    const host = await told(t, ['! time +453d']);
    assert.equal(clock(host), 'July 30, 1200, 01:30 pm');
    assert.equal(unused(host).length, 1);
    assert.match(unused(host)[0], /"\+453d" moves the story time more than 30 days at once; it moved 30 days/);
    assert.deepEqual(moved(host), ['moved 30 days: June 30, 1200, 1:30 pm → July 30, 1200, 1:30 pm']);
    const card = cards(host).at(-1);
    assert.deepEqual([card.line, card.applied], [moved(host)[0], true], 'the reply\'s Changes show the move');
    assert.match(card.detail, /30 days at once/);
    await sameEverywhere(t, host);
});

test('a clock face that goes back and an unknown word are not used; Changes shows the line and why', async t => {
    const host = await told(t, ['~ time 9:00 am']);
    assert.match(unused(host)[0], /earlier than the story time .*never goes back/);
    assert.deepEqual(moved(host), []);
    assert.deepEqual(cards(host).map(card => [card.applied, card.line]), [[false, '~ time 9:00 am']]);
    await host.send('Go.', reply(['! time sometime soon']));
    assert.deepEqual(unused(host), ['"sometime soon" is not a date or a stretch of time on this calendar.']);
    assert.deepEqual(moved(host), []);
    assert.equal(clock(host), 'June 30, 1200, 01:30 pm');
    await sameEverywhere(t, host);
});

test('a line read in part names the words it passed over', async t => {
    const host = await told(t, ['! time +3 eons at 6 pm']);
    assert.equal(clock(host), 'June 30, 1200, 06:00 pm');
    assert.deepEqual(unused(host), ['"+3 eons" was not read; the time was read from "6 pm" alone.']);
    assert.deepEqual(moved(host), [], 'the same day');
    await host.send('Go.', reply(['~ time blorp 8 pm']));
    assert.deepEqual(unused(host), ['"blorp" was not read; the time was read from "8 pm" alone.']);
});

test('a skip to the next day is a move; a clean line says nothing', async t => {
    const host = await told(t, ['! time next morning']);
    assert.deepEqual(unused(host), []);
    assert.deepEqual(days(host), [1]);
    assert.match(moved(host)[0], /^moved 1 day: June 30, 1200, 1:30 pm → July 1, 1200, /);
    await host.send('Go.', reply(['! time +5m']));
    assert.deepEqual([unused(host), moved(host), cards(host)], [[], [], []]);
    await sameEverywhere(t, host);
});

test('a stretch the reply\'s own date already covers is told as counted once', async t => {
    const host = await told(t, ['~ time July 2, 1200, 01:30 pm', '! time +2d']);
    assert.deepEqual(unused(host), ['This reply\'s date already covers the same stretch of time, so it was counted once.']);
    assert.deepEqual(days(host), [2]);
});

test('the joined form is one receipt with both reasons, and one move over the whole line', async t => {
    const host = await told(t, ['~ time July 2, 1200, 01:30 pm · ! time +90d']);
    assert.equal(receipts(host).length, 1);
    assert.deepEqual(days(host), [30]);
    assert.match(unused(host)[0], /past where this reply began/);
});

test('the first date after a clock with no date tells no days', async t => {
    const host = await newHost(t);
    await host.send('Go.', reply(['~ time 9:00 am']));
    await host.send('Go.', reply(['! time +2d']));
    assert.deepEqual(moved(host), [], 'the date is not known yet');
    await host.send('Go.', reply(['~ time June 3, 1200, 06:00 am']));
    assert.deepEqual(moved(host), []);
});

test('a swipe and a delete take the notices with their reply', async t => {
    const host = await told(t, ['! time +1d'], ['! time +453d']);
    assert.equal(unused(host).length, 1);
    await host.swipe(reply(['! time +1h']));
    assert.deepEqual([unused(host), moved(host)], [[], []]);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.deepEqual([unused(host), days(host)], [[], [1]]);
    await sameEverywhere(t, host);
});

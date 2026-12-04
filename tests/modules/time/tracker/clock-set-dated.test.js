// The reader's set date (`director.clock`) is a known date: it ends a clock that began at the calendar's default start, and the
// end goes and comes with the edit through a swipe, a delete, a rebuild and a fresh load.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';

const reply = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const time = host => host.sdk.query('director.time');
// The reply's time notices, without the line for the time it passed ("13:30 → 14:00 (+30 min)", time.replyLines).
const PASSED = /^\d\d:\d\d( |$)/;
const cards = host => (host.sdk.query('reply.changes', { index: host.ctx.chat.length - 1 })?.lines ?? []).map(card => card.line).filter(line => !PASSED.test(line));
const set = host => host.sdk.command('director.clock', { year: 1200, month: 6, day: 30, minutes: 600 });

async function newHost(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module] });
    t.after(() => host.close());
    return host;
}

// A story that has only given a clock time, then the reader sets the date.
async function setDate(t) {
    const host = await newHost(t);
    await host.send('Go.', reply(['~ time 9:00 am']));
    assert.equal(time(host).fromDefault, true);
    assert.equal((await set(host)).ok, true);
    assert.equal(time(host).fromDefault, undefined);
    assert.equal(time(host).text, 'June 30, 1200, 10:00 am');
    return host;
}
async function deleteLast(host) {
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
}
async function sameEverywhere(t, host) {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild != live');
    assert.deepEqual(host.store.problems(), []);
    const again = await newHost(t);
    await again.st.loadChat(structuredClone(host.ctx.chat));
    assert.deepEqual(again.store.problems(), []);
    assert.deepEqual(time(again), time(host), 'reload != live');
}

test('after the reader sets the date, a skip is dated and counts its days, and an earlier date is refused', async t => {
    const host = await setDate(t);
    await host.send('Go.', reply(['! time +2d']));
    const last = host.ctx.chat.at(-1).extra.storySuite.receipts.find(entry => entry.type === 'capture.time');
    assert.equal(last.summary, 'Story time: July 2, 1200, 10:00 am.');
    assert.deepEqual(cards(host), ['moved 2 days: June 30, 1200, 10:00 am → July 2, 1200, 10:00 am']);
    await host.send('Go.', reply(['~ time June 1, 1199, 08:00 am']));
    assert.equal(time(host).text, 'July 2, 1200, 10:00 am');
    assert.deepEqual(cards(host), ['~ time June 1, 1199, 08:00 am']);
    await sameEverywhere(t, host);
});

test('a swipe or a delete of the edited reply brings the default start back', async t => {
    const swiped = await setDate(t);
    await swiped.swipe(reply(['~ time 11:00 am']));
    assert.equal(time(swiped).fromDefault, true);
    await sameEverywhere(t, swiped);

    const host = await newHost(t);
    await host.send('Go.', reply(['~ time 9:00 am']));
    await host.send('Go.', reply(['! time +1h']));
    await set(host);
    await deleteLast(host);
    assert.equal(time(host).fromDefault, true);
    await sameEverywhere(t, host);
});

test('a delete of the reply that began the default start keeps the reader\'s date', async t => {
    const host = await newHost(t);
    await host.send('Go.', reply(['~ time 9:00 am']));
    await host.send('Go.', reply(['! time +1h']));
    await set(host);
    const at = host.ctx.chat.length - 4;
    await host.st.deleteMessage(at + 1);
    await host.st.deleteMessage(at);
    assert.equal(time(host).text, 'June 30, 1200, 10:00 am');
    assert.equal(time(host).fromDefault, undefined);
    await sameEverywhere(t, host);
});

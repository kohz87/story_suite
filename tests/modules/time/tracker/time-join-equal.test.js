// "! time +453d 6:15 am" is exactly the two lines "! time +453d" and "~ time 6:15 am": the same state and receipts live and after every replay.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';

const reply = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const forms = (stretch, clockTime) => [[`! time ${stretch} ${clockTime}`], [`! time ${stretch}`, `~ time ${clockTime}`]];
const EARLIER = 'The first move.';

async function newHost(t) {
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module] });
    host.settings.set('story-director', 'tracker.maxJump', 730);
    t.after(() => host.close());
    return host;
}
// The start, an earlier reply that moves the clock by `earlier`, then the reply under test.
async function told(t, start, earlier, lines) {
    const host = await newHost(t);
    await host.send('Go.', reply([`~ time ${start}`]));
    if (earlier) await host.send(EARLIER, reply([`! time ${earlier}`]));
    await host.send('Go on.', reply(lines));
    return host;
}

// What the two hosts must agree on: the clock's whole record, the Problems and what every receipt says. Record ids differ between hosts, so they are left out.
function seen(host) {
    const director = host.head().domains.director;
    return {
        text: host.sdk.query('director.time').text,
        time: director.time,
        problems: Object.values(director.problems ?? {}).map(problem => problem.text),
        receipts: host.ctx.chat.flatMap(message => message.extra?.storySuite?.receipts ?? [])
            .filter(entry => entry.type === 'capture.time').map(entry => ({ summary: entry.summary, data: entry.data, line: entry.line })),
    };
}
const dropEarlier = async host => {
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => message.mes === EARLIER) + 1);
    await host.turn.onChatChanged();
};

const sids = host => host.ctx.chat.map(message => message.extra?.storySuite?.sid).filter(Boolean);
// The whole stored state, without what each host draws at random: reply and receipt ids, and the pulse's dice.
function stored(host, ids) {
    const head = structuredClone(host.head());
    delete head.domains.director.pulse;
    return ids.reduce((text, id, n) => text.replaceAll(id, `reply${n}`), JSON.stringify(head)).replace(/rc_[0-9a-z]+/g, 'rc');
}

// Both forms through the same steps, compared after each. Returns the two-line host's view after the delete.
async function same(t, [start, earlier, stretch, clockTime], { more = false } = {}) {
    t.mock.method(console, 'warn', () => {});
    const hosts = [];
    for (const lines of forms(stretch, clockTime)) hosts.push(await told(t, start, earlier, lines));
    // The ids as first told: one left in the stored state after its reply is deleted still compares.
    const ids = hosts.map(sids);
    const what = `${start}, earlier ${earlier}, ${stretch} ${clockTime}`;
    const step = async (name, act) => {
        for (const [n, host] of hosts.entries()) await act?.(host, n);
        assert.deepEqual(seen(hosts[0]), seen(hosts[1]), `${what}: ${name}`);
        const [joined, two] = hosts.map((host, n) => stored(host, [...new Set([...ids[n], ...sids(host)])]));
        assert.equal(joined, two, `${what}: ${name}, the whole stored state`);
    };
    await step('live');
    await step('rebuild', host => host.store.rebuild());
    await step('reload', host => host.st.loadChat(structuredClone(host.ctx.chat)));
    if (more) {
        const index = hosts[0].ctx.chat.length - 1;
        const live = seen(hosts[0]);
        await step('Re-read', host => host.turn.reread(index));
        assert.deepEqual(seen(hosts[0]), live, `${what}: Re-read is live`);
        await step('swipe', (host, n) => host.swipe(reply(forms('+2d', 'dusk')[n])));
        await step('swipe back', host => host.st.swipeTo(index, 0));
        assert.deepEqual(seen(hosts[0]), live, `${what}: swiped back is live`);
    }
    await step('earlier delete', dropEarlier);
    const deleted = seen(hosts[1]);
    await step('delete, rebuild', host => host.store.rebuild());
    await step('delete, reload', host => host.st.loadChat(structuredClone(host.ctx.chat)));
    assert.deepEqual(seen(hosts[0]), deleted, `${what}: replay after the delete is stable`);
    if (more) {
        await step('rewind', async host => { await host.st.deleteMessage(host.ctx.chat.length - 1); await host.turn.onChatChanged(); });
    }
    return deleted;
}

const STARTS = ['June 29, 1200, 11:00 pm', 'June 30, 1200, 11:30 pm', 'June 30, 1200, 01:30 pm'];
const DELETED = ['+30m', '+1h', '+11h', '+20h', '+1d 3h'];
const CLOCKS = ['11 pm', '12:30 am', '1:00 pm', '6:15 am', 'dusk'];

for (const stretch of ['+2h', '+8h', '+1d 12h', '+10d 6h', '+1d', '+453d', '+900d']) {
    test(`${stretch} with a clock time is the two lines, over start times and earlier deletes`, async t => {
        for (const [a, start] of STARTS.entries()) {
            for (const [b, earlier] of DELETED.entries()) await same(t, [start, earlier, stretch, CLOCKS[(a + b) % CLOCKS.length]]);
        }
    });
}

test('Re-read, swipe and rewind give the two forms the same state', async t => {
    for (const row of [['June 29, 1200, 11:00 pm', '+1h', '+2h', '11 pm'], ['June 30, 1200, 01:30 pm', '+3d', '+453d', '6:15 am'], ['June 30, 1200, 01:30 pm', '+5h', '+8h', '11 pm']]) {
        await same(t, row, { more: true });
    }
});

test('a part-day stretch keeps its move when an earlier reply is deleted (both cases the review found)', async t => {
    assert.equal((await same(t, ['June 29, 1200, 11:00 pm', '+1h', '+2h', '11 pm'])).text, 'June 30, 1200, 11:00 pm');
    assert.equal((await same(t, ['June 30, 1200, 11:30 pm', '+1h', '+1d 12h', '12:30 am'])).text, 'July 2, 1200, 12:30 am');
});

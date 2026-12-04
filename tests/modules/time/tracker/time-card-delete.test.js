// A reply's time notices after an earlier reply is deleted (time-card.js): the days, the dates and whether a line was used are
// those of the story as it stands, as a fresh telling of the same replies gives them, on the head and per reply (`asOf`).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';

const START = '~ time June 30, 1200, 01:30 pm';
const reply = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const cards = (host, args = {}) => (host.sdk.query('reply.changes', { index: host.ctx.chat.length - 1, ...args })?.lines ?? []).map(({ line, detail, applied }) => ({ line, detail, applied }));
const perReply = host => cards(host, { asOf: host.ctx.chat.length - 1 });
// The time notices alone, without the line for the time it passed ("13:30 → 14:00 (+30 min)", time.replyLines).
const PASSED = /^\d\d:\d\d( |$)/;
const notices = list => list.filter(card => !PASSED.test(card.line));

async function newHost(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module] });
    t.after(() => host.close());
    host.settings.set('story-director', 'tracker.maxJump', 30);
    return host;
}
async function told(t, lines) {
    const host = await newHost(t);
    for (const line of lines) await host.send('Go.', reply([line]));
    return host;
}
// Deletes the second to last exchange (the middle one of three).
async function deleteMiddle(host) {
    const at = host.ctx.chat.length - 4;
    await host.st.deleteMessage(at + 1);
    await host.st.deleteMessage(at);
}

// The last reply's Changes after the delete of the middle one: live, per reply, after a rebuild and after a fresh load.
async function afterDelete(t, lines) {
    const host = await told(t, lines);
    cards(host);
    await deleteMiddle(host);
    const live = cards(host);
    assert.deepEqual(perReply(host), live, 'per reply');
    host.store.rebuild();
    assert.deepEqual(cards(host), live, 'rebuild');
    const again = await newHost(t);
    await again.st.loadChat(structuredClone(host.ctx.chat));
    assert.deepEqual(cards(again), live, 'reload');
    const fresh = await told(t, [lines[0], lines[2]]);
    return { host, live, fresh };
}

const SAME_AS_FRESH = [
    ['a refused clock face that is now used shows nothing', [START, '~ time 3:00 pm', '~ time 2:00 pm']],
    ['a clock face still refused quotes the story time as it is now', [START, '~ time 3:00 pm', '~ time 1:00 pm']],
    ['a date after a deleted skip counts its days from the clock now', [START, '! time +3d', '~ time July 10, 1200, 01:30 pm']],
    ['a skip after a deleted skip tells the dates as they are now', [START, '! time +3d', '! time +28d']],
    ['a short skip after a deleted one', [START, '! time +1d', '! time +2d']],
    ['a date a few days on', [START, '! time +1d', '~ time July 5, 1200, 01:30 pm']],
    ['a skip to the next morning', [START, '! time +3d', '! time next morning']],
    ['a clock face that rolls over to the next day', [START, '! time +3d', '! time 9:00 am']],
];
for (const [name, lines] of SAME_AS_FRESH) {
    test(`middle delete: ${name}`, async t => {
        const { host, live, fresh } = await afterDelete(t, lines);
        assert.equal(host.sdk.query('director.time').text, fresh.sdk.query('director.time').text);
        assert.deepEqual(live, cards(fresh));
    });
}

test('middle delete: a refused date stays not used, without quoting a story time that is gone', async t => {
    const { live } = await afterDelete(t, [START, '~ time July 5, 1200, 01:30 pm', '~ time July 3, 1200, 01:30 pm']);
    assert.deepEqual(live.map(card => [card.line, card.applied]), [['~ time July 3, 1200, 01:30 pm', false]]);
    assert.match(live[0].detail, /was before the story time when this reply was read, so it was not used\. Re-read/);
    assert.doesNotMatch(live[0].detail, /July 5, 1200/);
});

test('middle delete: a date cut at the longest jump says where the clock stops, and the days from now', async t => {
    const { host, live } = await afterDelete(t, [START, '! time +3d', '~ time September 1, 1200, 01:30 pm']);
    assert.equal(host.sdk.query('director.time').text, 'August 2, 1200, 01:30 pm');
    assert.equal(notices(live)[0].line, 'moved 33 days: June 30, 1200, 1:30 pm → August 2, 1200, 1:30 pm');
    assert.match(notices(live)[0].detail, /the story time stops at August 2, 1200, 01:30 pm\./);
});

test('the words that say "the next day" are not told as unread when the line landed there', async t => {
    for (const words of ['dawn the next day', 'following day 8 am', 'the day after, at noon', 'the following morning']) {
        const host = await told(t, [START, `! time ${words}`]);
        assert.deepEqual(notices(cards(host)).map(card => [card.line.startsWith('moved 1 day'), card.detail]), [[true, null]], words);
    }
    for (const [words, unread] of [['next morning, around 7 am', /7 am/], ['the next evening', /^"next"/]]) {
        const host = await told(t, [START, `! time ${words}`]);
        assert.match(notices(cards(host))[0].detail, unread, words);
    }
});

// "! time +453d 6:15 am" (the `timeJoin` rule mark): the stretch, then that clock time on the day it lands. Without the mark it reads as before.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { PRESETS, makeCalendar } from '../../../../modules/time/calendar.js';
import { splitTimeLine } from '../../../../modules/time/tracker/time.js';

const calendar = makeCalendar(PRESETS.gregorian);
const line = (op, name) => ({ op, kind: 'time', name, text: '' });
const read = (op, name, options = { calendar }) => splitTimeLine(line(op, name), options).map(piece => `${piece.op} ${piece.name}`);

test('a stretch and a clock time on one line are the two lines', () => {
    const forms = {
        '+453d 6:15 am': ['! +453d', '~ 6:15 am'], '+10d, 7 pm': ['! +10d', '~ 7 pm'], '+2d at dusk': ['! +2d', '~ dusk'],
        '+3d noon': ['! +3d', '~ noon'], '+1d 4h 19:30': ['! +1d 4h', '~ 19:30'], 'an hour and 30 minutes later, at night.': ['! an hour and 30 minutes later', '~ night'],
        '<+2d in the evening>': ['! +2d', '~ evening'], '+2d 6:15 p.m.': ['! +2d', '~ 6:15 p.m'],
    };
    for (const [words, expected] of Object.entries(forms)) {
        assert.deepEqual(read('!', words), expected, words);
        assert.deepEqual(read('!', words, {}), [`! ${words}`], `no calendar (no mark): ${words}`);
    }
});

test('any other line is left whole', () => {
    for (const words of ['+453d', '+1d 4h', '6:15 am', 'tomorrow evening', 'next morning', '+3d to the evening market', '+3d 25:99 pm', '+3d 13 pm',
        '+2d March 3, 1200, 6:15 am', '+2d dusk on March 3', '+2d 7', 'at dusk +2d', '+2d next morning']) {
        assert.deepEqual(read('!', words), [`! ${words}`], words);
    }
    assert.deepEqual(read('~', '+2d 6:15 am'), ['~ +2d 6:15 am']);
    assert.deepEqual(read('~', 'March 3, 1200 · ! time +2h'), ['~ March 3, 1200', '! +2h'], 'the date form is as it was');
});

const reply = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const clock = host => host.sdk.query('director.time').text;
const minutes = host => host.head().domains.director.time.minutes;
const record = (host, index = host.ctx.chat.length - 1) => host.ctx.chat[index].extra.storySuite;
const problems = host => Object.values(host.head().domains.director.problems ?? {}).map(problem => problem.text);
const receipt = host => record(host).receipts.filter(entry => entry.type === 'capture.time').at(-1);
const START = '~ time June 30, 1200, 01:30 pm';
const JUMP = '! time +453d 6:15 am';
const LANDED = 'September 26, 1201, 06:15 am';

async function newHost(t, st) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), chat: () => host?.ctx.chat ?? [] } });
    host = await createHost({ modules: [module], ...(st ? { st } : {}) });
    t.after(() => host.close());
    host.settings.set('story-director', 'tracker.maxJump', 730);
    return host;
}
async function told(t, ...replies) {
    const host = await newHost(t);
    for (const lines of [[START], ...replies]) await host.send('Go.', reply(lines));
    return host;
}

test('a reply written now lands the stretch and the clock time, with no Problem; both forms give the same clock', async t => {
    const host = await told(t, [JUMP]);
    assert.ok(record(host).rules.includes('timeJoin'));
    assert.equal(clock(host), LANDED);
    assert.deepEqual(problems(host), []);
    assert.equal(receipt(host).data.kind, 'day');
    const two = await told(t, ['! time +453d', '~ time 6:15 am']);
    assert.equal(minutes(host), minutes(two));
});

test('a reply without the mark reads the line as before, the same on every Re-read', async t => {
    const host = await told(t, [JUMP]);
    const index = host.ctx.chat.length - 1;
    record(host).rules = record(host).rules.filter(rule => rule !== 'timeJoin');
    assert.equal((await host.turn.reread(index)).ok, true);
    assert.equal(clock(host), 'July 1, 1200, 06:15 am');
    const first = JSON.stringify(host.head());
    await host.turn.reread(index);
    assert.equal(JSON.stringify(host.head()), first);
});

test('a clock time earlier than now on the same day is refused as in the two-line form, and the stretch stays', async t => {
    const host = await told(t, ['! time +2h 1:00 pm']);
    assert.equal(clock(host), 'June 30, 1200, 03:30 pm');
    const two = await told(t, ['! time +2h', '~ time 1:00 pm']);
    assert.deepEqual(problems(host), problems(two));
    assert.equal(problems(host).length, 1);
});

test('the longest jump holds for the whole reply', async t => {
    const host = await told(t, ['! time +900d 6:15 pm', '! time +30d 9 pm']);
    const start = calendar.parse('June 30, 1200, 01:30 pm').abs;
    assert.equal(minutes(host), start + 730 * 1440);
    assert.ok(problems(host).some(text => /730 days/.test(text)));
});

test('the same stretch counts once: a date, then a stretch and a clock time covering it', async t => {
    const host = await told(t, ['~ time July 10, 1200, 01:30 pm', '! time +10d 7 pm']);
    assert.equal(clock(host), 'July 10, 1200, 07:00 pm');
});

test('replay equals live: Re-read, swipe and back, Continue, rebuild, reload', async t => {
    const host = await told(t, [JUMP]);
    const index = host.ctx.chat.length - 1, live = JSON.stringify(host.head());
    const same = what => assert.equal(JSON.stringify(host.head()), live, what);
    await host.turn.reread(index);
    same('Re-read');
    await host.swipe(reply(['! time +2d at dusk']));
    assert.equal(clock(host), 'July 2, 1200, 07:00 pm');
    await host.st.swipeTo(index, 0);
    same('swipe back');
    await host.cont('\n\nMore words.');
    assert.equal(clock(host), LANDED);
    const continued = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), continued, 'rebuild');
    await host.st.loadChat(structuredClone(host.ctx.chat));
    assert.equal(JSON.stringify(host.head()), continued, 'reload');
});

test('rewind, and the delete of an earlier reply, replay the same after a reload', async t => {
    const host = await told(t, [JUMP], ['! time +1h']);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    await host.turn.onChatChanged();
    assert.equal(clock(host), LANDED, 'rewind');
    await host.send('On.', reply(['! time +1h']));
    await host.st.deleteMessage(1);
    await host.turn.onChatChanged();
    const rebuilt = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), rebuilt);
    await host.st.loadChat(structuredClone(host.ctx.chat));
    assert.equal(JSON.stringify(host.head()), rebuilt);
});

// The history without the earlier reply, and a host that was never told it: the same clock, also after a rebuild and a reload.
async function followsDelete(t, joined, kind) {
    const host = await told(t, ['! time +3d'], [joined]);
    assert.equal(receipt(host).data.kind, kind);
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => message.mes.includes('! time +3d\n')));
    await host.turn.onChatChanged();
    const fresh = await told(t, [joined]);
    const two = await told(t, joined.replace(/^(! time \+\S+) (.*)$/, '$1\n~ time $2').split('\n'));
    assert.equal(minutes(host), minutes(fresh), 'as a fresh telling');
    assert.equal(minutes(host), minutes(two), 'as the two lines');
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild');
    await host.st.loadChat(structuredClone(host.ctx.chat));
    assert.equal(JSON.stringify(host.head()), live, 'reload');
}

test('deleting an earlier reply moves a later clock time with the day, as a fresh telling does', t => followsDelete(t, JUMP, 'day'));

test('so does a clock time later in the day than the one the stretch lands on', t => followsDelete(t, '! time +10d 7:00 pm', 'same'));

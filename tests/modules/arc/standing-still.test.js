// Arc planning by itself when an arc stands still: a beat with no date (or one long past) no longer holds the next arc back for good. It counts as
// coming up until no beat of the arc has changed for the stall window in story days and for five replies; a single long skip is not standing still.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createFakeModel, createHost } from '../../../testkit/index.js';
import { PRESETS, makeCalendar } from '../../../modules/time/calendar.js';
import { createModule } from '../../../modules/director/module.js';
import { createArcController } from '../../../modules/arc/index.js';
import { arcMoved, autoPlanReason } from '../../../modules/arc/plan.js';
import { browserStore } from '../../../modules/director/screens/index.js';

const DAY = 1440;
const calendar = makeCalendar(PRESETS.gregorian);
const now = calendar.parse('June 3, 1200, 08:00 am', { reference: null }).abs;
const beat = (on = '') => ({ kind: 'beat', status: 'active', arc: 'arc_a', fields: on ? { on } : {}, offer: false });
const arc = { id: 'arc_a', active: true };
const why = (over = {}) => autoPlanReason({ threads: [beat()], arc, now, calendar, lowThreads: 0, turn: 100, ...over });
const ago = (days, replies) => ({ time: now - days * DAY, turn: 100 - replies });

test('a beat with no date: stalled only after the window in story days and five replies with no beat changed', () => {
    assert.equal(why({ moved: ago(8, 5) }), 'stalled');
    assert.equal(why({ moved: ago(66, 129) }), 'stalled');
    assert.equal(why({ moved: ago(8, 4) }), null, 'one long skip: the arc gets its replies first');
    assert.equal(why({ moved: ago(7, 50) }), null, 'the window is not over');
    assert.equal(why({ moved: ago(8, 50), stallDays: 30 }), null, 'the reader\'s own window');
    assert.equal(why({ moved: null }), null, 'nothing says when it last changed: it counts as coming up, as before');
    assert.equal(why({ moved: ago(8, 50), turn: null }), null);
    assert.equal(why({ moved: ago(8, 50), calendar: null }), null, 'no calendar, no days to count');
});

test('a dated beat: near is coming up whatever else stands still; long past counts like one with no date; far is stalled as before', () => {
    const on = days => calendar.format(calendar.addDays(now, days));
    const still = { moved: ago(60, 50) };
    assert.equal(why({ threads: [beat(on(3))], ...still }), null);
    assert.equal(why({ threads: [beat(on(-3))], ...still }), null, 'a few days late is still due');
    assert.equal(why({ threads: [beat(on(-30))], ...still }), 'stalled');
    assert.equal(why({ threads: [beat(on(-30))], moved: ago(2, 2) }), null, 'late, but the arc plays on');
    assert.equal(why({ threads: [beat(on(30))], moved: ago(0, 0) }), 'stalled');
    assert.equal(why({ threads: [beat(), beat(on(3))], ...still }), null, 'one beat coming up is enough');
});

test('a stalled arc is asked about again only five replies after the last plan was asked for', () => {
    assert.equal(why({ moved: ago(60, 50), repliesSincePlan: 4 }), null);
    assert.equal(why({ moved: ago(60, 50), repliesSincePlan: 5 }), 'stalled');
});

test('when an arc last moved: the newest change of its own beats, by reply, then by minute', () => {
    const row = (kind, of, turn, time) => ({ kind, track: { arc: of, changed: { turn, time } } });
    const threads = { a: row('beat', 'arc_a', 4, 10), b: row('beat', 'arc_a', 7, 30), c: row('beat', 'arc_a', 7, 20), d: row('beat', 'arc_b', 9, 90), e: row('hook', 'arc_a', 9, 90), f: { kind: 'beat', track: { arc: 'arc_a' } } };
    assert.deepEqual(arcMoved({ threads }, 'arc_a'), { time: 30, turn: 7 });
    assert.deepEqual(arcMoved({ threads: { ...threads, g: { kind: 'beat', track: { arc: 'arc_a', changed: { turn: 2, time: 5 }, closed: { turn: 8, time: 40 } } } } }, 'arc_a'), { time: 40, turn: 8 }, 'a beat that slipped moves the arc on too');
    assert.equal(arcMoved({ threads: { f: threads.f } }, 'arc_a'), null);
    assert.equal(arcMoved({ threads }, undefined), null);
    assert.equal(arcMoved(null, 'arc_a'), null);
});

const said = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const PLAN = '<plan>\nARC: The Drowned Bell — the old bell rings\nBEAT: Bell Rings — it tolls\nBEAT: Diver Missing — gone\n</plan>';
const NEXT = '<plan>\nARC: Second Tide — the sea comes back\nBEAT: High Water — the quay floods\n</plan>';

async function story(t, plans) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    const model = createFakeModel(plans);
    host = await createHost({ callModel: model, modules: [module], settings: { modules: { 'story-director': { 'arc.trigger': 'auto', 'arc.autoAccept': true, 'arc.lowThreads': 0, 'tracker.maxJump': 365 } } } });
    t.after(() => host.close());
    const kept = new Map();
    const store = browserStore({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)) });
    const planner = createArcController({ sdk: () => host.sdk, chat: () => host.ctx.chat, chatId: () => 'chat-1', store, notify: () => {} });
    const say = async (lines = []) => { await host.send('On.', said('The story goes on.', lines)); await planner.onTurn({ index: host.ctx.chat.length - 1, type: 'normal' }); };
    const current = () => host.sdk.query('director.arc').current;
    return { host, model, say, current };
}

test('on the host: a month passes with one beat left unplayed; the next arc comes after five quiet replies, not at the skip', async t => {
    const { host, model, say, current } = await story(t, [PLAN, NEXT]);
    await say(['~ time June 3, 1200, 08:00 am', '+ hook Old Debt — Mira owes the guild']);
    assert.equal(current().key, 'The Drowned Bell');
    await say(['! beat Bell Rings — it tolled']);
    assert.deepEqual(current().beats, { done: 1, total: 2 });
    for (let n = 0; n < 6; n += 1) await say(['! time +1h']);
    assert.equal(model.calls.length, 1, 'the same day: the last beat may still come');
    await say(['! time +30d']);
    assert.equal(current().key, 'Second Tide', 'it had stood still for replies already, and now for days');
    assert.equal(model.calls.length, 2);
    await say(['! time +30d']);
    assert.equal(current().key, 'Second Tide', 'a skip right after: the new arc keeps its replies');
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'replay equals live');
    assert.equal(model.calls.length, 2);
});

test('on the host: a dated beat slips and frees the one after it; the arc keeps it for another window', async t => {
    const dated = '<plan>\nARC: The Long Voyage — a ship comes home\nBEAT: Ship Lands — it docks | on: in 5 days\nBEAT: Cargo Opened — what it brought | after: Ship Lands\n</plan>';
    const { model, say, current } = await story(t, [dated, NEXT]);
    await say(['~ time June 3, 1200, 08:00 am', '+ hook Old Debt — Mira owes the guild']);
    assert.equal(current().key, 'The Long Voyage');
    for (let day = 1; day <= 13; day += 1) { await say(['! time +1d']); assert.equal(current().key, 'The Long Voyage', `day ${day}`); }
    assert.equal(model.calls.length, 1);
    for (let day = 14; day <= 20; day += 1) await say(['! time +1d']);
    assert.equal(current().key, 'Second Tide', 'and no longer than that');
});

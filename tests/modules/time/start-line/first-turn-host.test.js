// What the greeting's start line drives in the chat's first turn: the early step comes before every beforeGenerate hook, so the map, the cast, the first
// prompt, the held start state and the news all begin from the line's date and place, never the pack's.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calendarOf, packCalendarOf, settingsFrom } from '../../../../modules/time/tracker/time.js';
import { makeCalendar } from '../../../../modules/time/calendar.js';
import { partyRegionOf } from '../../../../modules/world/chronicle/world-daily/party-region.js';
import { LINE, chronicle, dailyOf, lined, pack, say, sound, startHost } from './start.helpers.js';

const prompt = request => request.chat.map(message => message.content).join('\n');
const discovered = h => h.sdk.query('atlas.places', { discovered: true }).map(entry => entry.name);
const met = h => Object.entries(h.head().domains.cast.people).filter(([, entry]) => entry.met).map(([id]) => id);

test('the first turn plans on the line: only its place is visited and met, the unborn are held, and the first prompt has its date and place', async () => {
    const h = await startHost({ greetings: [lined(LINE)] });
    await say(h);
    assert.deepEqual(discovered(h), ['Hulkrow'], 'the pack\'s start place is not marked visited');
    assert.deepEqual(met(h), ['startline:docker'], 'met at the line\'s place, nobody from the pack\'s, and not the one not born yet');
    assert.equal(h.head().domains.cast.prologue, true);
    const first = prompt(h.st.requests[0]);
    assert.match(first, /Place: Hulkrow \(town, Thousand Sails\)/);
    assert.doesNotMatch(first, /611/);
    // (the item grammar's own example names "Bluewatch cottage"; no other mention of the pack's start place)
    assert.doesNotMatch(first, /Bluewatch(?! cottage)|Brenna|Pim/);
    assert.equal(partyRegionOf((name, args) => h.sdk.query(name, args), h.head()), 'sails', 'news is heard from the line\'s region');
    const order = h.sdk.receipts().map(entry => entry.receipt.type);
    const early = [order.indexOf('director.seed'), order.indexOf('scene.startPlace')];
    assert.ok(early[0] >= 0 && early[0] < early[1], 'the clock before the place');
    for (const type of ['packs.frame', 'atlas.visit', 'cast.sync', 'cast.meet']) assert.ok(Math.max(...early) < order.indexOf(type), `committed before ${type}`);
    await sound(h, 'first turn');
    h.done();
});

test('start.world waits for the pack\'s start date and is applied as of it', async () => {
    const h = await startHost({ greetings: [lined(LINE)] });
    await say(h);
    const unrest = () => chronicle(h).conditions?.['unrest@Bluewatch'] ?? null;
    assert.equal(unrest(), null);
    assert.equal(dailyOf(h).facts['early-flood'], undefined);
    const startDay = dailyOf(h).held;
    const today = () => Math.floor(h.sdk.query('director.time').minutes / 1440);
    assert.ok(startDay - today() > 4000, 'twelve years off');
    while (startDay - today() > 1) await say(h, [`! time +${Math.min(3650, startDay - today() - 1)}d`]);
    assert.equal(unrest(), null, 'not the day before');
    await say(h, ['! time +1d']);
    assert.ok(unrest());
    assert.equal(dailyOf(h).facts['early-flood'].day, startDay);
    await sound(h, 'arrived');
    h.done();
});

test('the calendar the line is read on is the one the clock is seeded on', async () => {
    for (const settings of [{}, { modules: { 'story-director': { 'tracker.calendar.preset': 'custom', 'tracker.calendar.era': 'AB', 'tracker.calendar.months': [{ name: 'Haywane', days: 30 }, { name: 'Goldwane', days: 30 }] } } }]) {
        const h = await startHost({ greetings: [lined('<!-- ~ start 599-2-01 07:00 -->')], settings: structuredClone(settings) });
        const stored = h.sdk.settings('story-director');
        const own = Object.fromEntries(Object.entries(stored).filter(([key]) => key.startsWith('tracker.calendar.')).map(([key, value]) => [key.slice('tracker.calendar.'.length), value]));
        assert.deepEqual(makeCalendar(h.sdk.query('director.calendar')).config, calendarOf(settingsFrom({ calendar: own }), packCalendarOf((name, args) => h.sdk.query(name, args))).config);
        await say(h);
        assert.deepEqual(h.sdk.query('director.time').parts && [h.sdk.query('director.time').parts.month, h.sdk.query('director.time').parts.year], [2, 599]);
        h.done();
    }
});

test('a month the calendar has not got is refused with a Problem that names the months', async () => {
    const h = await startHost({ greetings: [lined('<!-- ~ start 599-40-01 -->')], packText: pack() });
    await say(h);
    const problem = h.turn.problems().find(item => item.code === 'START_DATE');
    assert.match(problem.message, /calendar has the months January/);
    assert.equal(h.sdk.query('director.time').parts.year, 611);
    h.done();
});

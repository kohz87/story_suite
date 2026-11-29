// The time setting "Start the story N years before the world's start date" (`prologueYears`): read once when a new chat's clock is first seeded, stored on the seed, so a
// later change of the setting moves no chat; 0 seeds as before. A player reaches a prologue with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createModule } from '../../../../modules/director/module.js';
import { calendarOf } from '../../../../modules/time/tracker/time.js';
import { seedFor, seedHook } from '../../../../modules/time/tracker/seed.js';
import { dailyOf, reply } from './daily-host.helpers.js';
import { check, fact, host, packWith, play, unrest } from './prologue-fix.helpers.js';

const timeOf = h => h.sdk.query('director.time').minutes;
const dateText = h => calendarOf({}, null).fromAbs(timeOf(h));
const seeds = h => h.sdk.receipts().filter(entry => entry.receipt.type === 'director.seed');
const dayAt = h => { const at = dateText(h); return [at.year, at.month + 1, at.day]; };

test('the schema has the setting: a whole number of years 0..30, 0 by default', () => {
    const settings = createModule().settings;
    const field = settings.schema['tracker.prologueYears'];
    assert.deepEqual([field.type, field.min, field.max, settings.defaults['tracker.prologueYears']], ['int', 0, 30, 0]);
    assert.equal(field.label, 'Start the story N years before the world\'s start date');
});

test('12 years: the new chat starts on the same month and day 12 years back, held; a later change of the setting moves nothing', async () => {
    const h = await host({ years: 12 });
    await play(h);
    assert.deepEqual(dayAt(h), [599, 10, 1]);
    assert.equal(seeds(h)[0].receipt.data.yearsBefore, 12);
    assert.equal(unrest(h), null);
    assert.equal(fact(h), null);
    assert.ok(Number.isInteger(dailyOf(h).held));
    assert.equal(h.head().domains.cast.prologue, true);
    h.settings.set('story-director', 'tracker.prologueYears', 3);
    await h.swipe(reply('Again.', ['~ place Highmark']));
    assert.deepEqual(dayAt(h), [599, 10, 1], 'a swipe of the first reply');
    await play(h, ['! time +1d']);
    assert.deepEqual(dayAt(h), [599, 10, 2]);
    assert.equal((await h.sdk.reread(2)).ok, true);
    assert.deepEqual(dayAt(h), [599, 10, 2], 'a Re-read of the first reply');
    assert.equal(seeds(h).length, 1);
    await check(h, 'prologue by setting');
    h.done();
});

test('0 (and the default) seeds as before, with nothing added to the stored command', async () => {
    for (const years of [0, undefined]) {
        const h = await host({ years });
        await play(h);
        assert.deepEqual(dayAt(h), [611, 10, 1]);
        assert.equal('yearsBefore' in seeds(h)[0].receipt.data, false);
        assert.ok(unrest(h));
        assert.equal('prologue' in dailyOf(h), false);
        h.settings.set('story-director', 'tracker.prologueYears', 9);
        await play(h);
        assert.deepEqual(dayAt(h), [611, 10, 1], 'a chat already begun does not move');
        h.done();
    }
});

test('only a chat that is just beginning goes back: one the reader has written more in is seeded on the date', () => {
    const query = name => (name === 'packs.calendar' ? { builtIn: true, world: 'w', pack: null, months: [], start: { year: 611, month: 'October', day: 1, hour: 7 } } : null);
    const asked = readers => seedHook({ state: { domains: { director: { time: { minutes: null } } }, meta: {} }, settings: { prologueYears: 12 }, query, chat: { readers } }).commands[0].payload;
    assert.deepEqual(asked(1), { yearsBefore: 12 });
    assert.deepEqual(asked(2), {});
});

test('29 February: the year 12 earlier that has no such day starts on 28 February', () => {
    const query = name => (name === 'packs.calendar' ? { builtIn: true, world: 'w', pack: null, months: [], start: { year: 2024, month: 'February', day: 29, hour: 7 } } : null);
    const director = { time: { minutes: null } };
    for (const [years, want] of [[1, [2023, 2, 28]], [4, [2020, 2, 29]], [0, [2024, 2, 29]]]) {
        const seed = seedFor(director, {}, query, years);
        const at = seed.calendar.fromAbs(seed.minutes);
        assert.deepEqual([at.year, at.month + 1, at.day], want, String(years));
    }
});

test('the start state arrives when a story begun by the setting reaches the date', async () => {
    const h = await host({ years: 1, pack: packWith() });
    await play(h);
    assert.equal(unrest(h), null, 'a year early, nothing yet');
    assert.ok(Number.isInteger(dailyOf(h).held));
    for (let n = 0; n < 7 && !unrest(h); n += 1) await play(h, ['! time +60d']);
    assert.ok(unrest(h));
    assert.ok(fact(h));
    await check(h, 'arrived');
    h.done();
});

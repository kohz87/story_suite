// A prologue begun by a greeting's start line: the chat's clock starts on the line's date, the world's start state waits for the pack's date, and replay keeps it.
// The removed setting `prologueYears` moves no new chat; a seed stored with `yearsBefore` still gives the clock it gave.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createModule } from '../../../../modules/director/module.js';
import { calendarOf } from '../../../../modules/time/tracker/time.js';
import { seedCommand, seedHook } from '../../../../modules/time/tracker/seed.js';
import { dailyOf, newHost, reply } from './daily-host.helpers.js';
import { check, fact, host, packWith, play, unrest } from './prologue-fix.helpers.js';

const timeOf = h => h.sdk.query('director.time').minutes;
const dayAt = h => { const at = calendarOf({}, null).fromAbs(timeOf(h)); return [at.year, at.month + 1, at.day]; };
const seeds = h => h.sdk.receipts().filter(entry => entry.receipt.type === 'director.seed');

test('the setting prologueYears is gone: no schema entry, no default, and a stored value seeds on the pack\'s date', async () => {
    const settings = createModule().settings;
    assert.equal(Object.hasOwn(settings.schema, 'tracker.prologueYears'), false);
    assert.equal(Object.hasOwn(settings.defaults, 'tracker.prologueYears'), false);
    const h = await newHost(true, {}, { modules: { 'story-director': { 'tracker.prologueYears': 12 } } }, packWith());
    await play(h);
    assert.deepEqual(dayAt(h), [611, 10, 1]);
    assert.equal('yearsBefore' in seeds(h)[0].receipt.data, false);
    assert.ok(unrest(h));
    assert.equal('prologue' in dailyOf(h), false);
    h.done();
});

test('12 years back by the greeting: the new chat starts on the line\'s date, held; a swipe and a Re-read of the first reply keep it', async () => {
    const h = await host({ years: 12 });
    await play(h);
    assert.deepEqual(dayAt(h), [599, 10, 1]);
    assert.equal(seeds(h)[0].receipt.data.greeting, true);
    assert.equal(unrest(h), null);
    assert.equal(fact(h), null);
    assert.ok(Number.isInteger(dailyOf(h).held));
    assert.equal(h.head().domains.cast.prologue, true);
    await h.swipe(reply('Again.', ['~ place Highmark']));
    assert.deepEqual(dayAt(h), [599, 10, 1], 'a swipe of the first reply');
    await play(h, ['! time +1d']);
    assert.deepEqual(dayAt(h), [599, 10, 2]);
    assert.equal((await h.sdk.reread(2)).ok, true);
    assert.deepEqual(dayAt(h), [599, 10, 2], 'a Re-read of the first reply');
    assert.equal(seeds(h).length, 1);
    await check(h, 'prologue by greeting');
    h.done();
});

test('a seed stored with yearsBefore gives the same clock when the command runs again (29 February becomes 28 February)', () => {
    const query = name => (name === 'packs.calendar' ? { builtIn: true, world: 'w', pack: null, months: [], start: { year: 2024, month: 'February', day: 29, hour: 7 } } : null);
    for (const [years, want] of [[1, [2023, 2, 28]], [4, [2020, 2, 29]], [undefined, [2024, 2, 29]]]) {
        const director = { time: { minutes: null } };
        const ctx = { cause: 'system', caller: null, settings: () => ({}), query, draft: () => director, claim: () => true, fail: (code, message) => { throw new Error(`${code}: ${message}`); } };
        const out = seedCommand(ctx, years ? { yearsBefore: years } : {});
        const at = calendarOf({}, null).fromAbs(out.data.minutes);
        assert.deepEqual([at.year, at.month + 1, at.day], want, String(years));
    }
});

test('seedHook asks for nothing but the pack\'s start, whatever the settings hold, and nothing while a greeting is being written', () => {
    const query = name => (name === 'packs.calendar' ? { builtIn: true, world: 'w', pack: null, months: [], start: { year: 611, month: 'October', day: 1, hour: 7 } } : null);
    const view = { state: { domains: { director: { time: { minutes: null } } }, meta: {} }, settings: { prologueYears: 12 }, query, chat: { readers: 1 } };
    assert.deepEqual(seedHook(view, {}).commands[0].payload, {});
    assert.equal(seedHook(view, { writesGreeting: true }), undefined);
});

test('the start state arrives when a story begun by a greeting reaches the date', async () => {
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

// Arsveil-Type0: Bluewatch stands at the start date. A chat that starts years early is stepped through autumn CY 611 and on with the wild at its
// worst and the fall's own rolls forced: the fall waits until 30 days after the Thinning. A chat that already holds a fall never opens the Thinning.
// The years before it each have their usual autumn Thinning, so the wild is not left to build.
// The years before are stepped as in a prologue chat begun before the rule mark `prologueNews`, whose events count (arsveil-type0-news-only.test.js has the newer ones).
// The world is read through a real host; the days are stepped by `runDays` with every draw seeded here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { readWorld } from '../../modules/world/chronicle/world-daily/read-world.js';
import { runDays } from '../../modules/world/daily/step.js';
import { seededDraw } from '../../modules/world/daily/chance.js';
import { dailyOf, newHost, reply } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const PC_YEARS_EARLY = 3;
const TALLIES = 'bw-first-week-tallies';
const RUMOUR = 't0-muster-rumour';
const COMPANY = 'bw-famous-company';
const FALL = 'bw-bluewatch-falls';
const THINNING = 'bw-thinning-opens';
const BEFORE = 't0-thinning-autumn';
const AFTER = 'bg-thinning-autumn';
// Rolls that always hit: the pressure on the Reach and the chain that ends in the fall. Every other roll is the seeded one.
const FORCED = new Set(['t0-wild-unhunted', 't0-wild-builds', 'bw-northern-families', FALL, COMPANY]);
const draw = (day, key) => (FORCED.has(key) ? 0 : seededDraw('fall-gate', day, key));

/** The world and calendar as a chat three years early reads them, and the story day of the start date; `wild` replaces the wild's first score. */
async function prologue({ wild = 90 } = {}) {
    const year = JSON.parse(WORLD).content.start.date.year - PC_YEARS_EARLY;
    const host = await newHost(true, {}, undefined, WORLD);
    try {
        assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
        await host.st.loadChat([aiMessage(`<!-- ~ start CY ${year}-10-01 07:00 -->\nThe story begins.`)]);
        await host.send('Go on.', reply('Time passes.'));
        const world = readWorld((name, args) => host.sdk.query(name, args));
        // Unless a test asks for the pack's own score (`wild: null`), the wild starts at its worst.
        if (wild !== null) world.scores = world.scores.map(score => (score.id === 'wild-swarm' ? { ...score, start: wild } : score));
        const holdUntil = dailyOf(host).prologue;
        const first = Math.floor(host.sdk.query('director.time').minutes / 1440);
        assert.ok(Number.isInteger(holdUntil) && holdUntil - first > 1000, 'a prologue chat, years before the start date');
        return { world, calendar: host.sdk.query('director.calendar', {}), holdUntil, first };
    } finally { host.done(); }
}

/** A run that steps to a day at a time, keeping each event's first firing, every Thinning and everything that happened to Clover. */
function runner({ calendar, holdUntil }, rolls = draw) {
    const run = { state: null, table: {}, fired: {}, thinnings: [], clover: [] };
    run.to = (world, today, partyRegion = '') => {
        const out = runDays({ state: run.state, table: run.table, world, today, seed: 'fall-gate', draw: rolls, calendar, holdUntil, partyRegion });
        run.state = out.daily;
        run.table = out.conditions;
        for (const entry of out.report.journal) {
            if (!entry.fired) continue;
            run.fired[entry.by] ??= entry.day;
            if ([BEFORE, THINNING, AFTER].includes(entry.by)) run.thinnings.push([entry.by, entry.day]);
        }
        for (const list of [out.report.moves, out.report.released, out.report.deaths]) run.clover.push(...list.filter(item => JSON.stringify(item).includes('clover')));
    };
    return run;
}

// The pack's one-offs that build the pressure wait for the start date now; a chat from before that can hold them already, so these runs let them come early.
const pressed = world => ({ ...world, events: world.events.map(event => (event.requires?.includes('start') ? { ...event, requires: event.requires.filter(text => text !== 'start') } : event)) });

test('from three years early: Bluewatch stands and Clover keeps the desk on the start date; the fall can come 30 days after the Thinning', async () => {
    const setup = await prologue();
    const { holdUntil, first } = setup;
    const world = pressed(setup.world);
    const desk = world.cast.find(person => person.id === 'clover');
    assert.equal(desk.start.place, 'bluewatch-village-guild-office');
    const run = runner(setup);
    for (let today = first; today < holdUntil; today += 30) run.to(world, today);
    run.to(world, holdUntil);
    assert.ok(run.fired['bw-northern-families'] < holdUntil - 300, 'the pressure was there long before the start: only the new gate holds the fall back');
    assert.equal(run.fired[THINNING], holdUntil, 'the Thinning opens on the start date');
    assert.equal(run.fired[FALL], undefined);
    assert.equal(run.table['fallen@Bluewatch Village'], undefined);
    assert.deepEqual([run.clover, run.state.cast.clover], [[], undefined], 'nothing has moved Clover');
    for (let today = holdUntil + 1; today <= holdUntil + 29; today += 1) run.to(world, today);
    assert.equal(run.fired[FALL], undefined, 'not within 30 days of the Thinning');
    for (let today = holdUntil + 30; today <= holdUntil + 150 && !run.fired[FALL]; today += 1) run.to(world, today);
    assert.ok(run.fired[FALL] >= holdUntil + 30, `the fall still happens (day ${run.fired[FALL]})`);
    assert.ok(run.table['fallen@Bluewatch Village']);
});

test('a chat that already holds a fall from before the start date: no rumour of the Muster after it, no Thinning, no first tallies', async () => {
    const setup = await prologue();
    const { world, holdUntil, first } = setup;
    // The pack as it was: the fall did not wait for the Thinning.
    const old = {
        ...world,
        events: pressed(world).events.map(event => (event.id === FALL ? { ...event, requires: event.requires.filter(text => !text.startsWith(`fired:${THINNING}`)) } : event)),
    };
    const run = runner(setup);
    for (let today = first; today < holdUntil; today += 30) {
        run.to(old, today);
        if (run.fired[FALL]) break;
    }
    assert.ok(run.fired[FALL] < holdUntil, 'the old pack brings Bluewatch down before the start date');
    // The new pack is installed there: the same chat goes on past the start date.
    for (let today = run.state.day + 30; today <= holdUntil + 30; today += 30) run.to(world, today);
    assert.deepEqual([run.fired[RUMOUR], run.fired[THINNING], run.fired[TALLIES]], [undefined, undefined, undefined]);
    assert.ok(run.clover.length > 0, 'the old fall moved Clover, and the run saw it');
    assert.deepEqual([run.state.events[THINNING].state, run.state.events[TALLIES].state], ['replaced', 'replaced']);
});

test('a festival the story sets at Bluewatch in an autumn before the start date does not bring the company that comes for the Thinning', async () => {
    const setup = await prologue();
    const { world, first } = setup;
    const run = runner(setup);
    run.table = { 'festival@Bluewatch Village': { name: 'festival', scope: 'place', ref: 'Bluewatch Village', since: first * 1440, fadesAt: (first + 10) * 1440, by: 'story', why: 'a story line', rev: 0 } };
    run.to(world, first, 'bluewatch-reach');
    assert.equal(run.fired[COMPANY], undefined);
});

test('one Thinning every autumn from CY 608 to 612: the usual one before 611, the Open Muster in 611, then the yearly one; the wild stays under 50 to the start', async () => {
    const setup = await prologue({ wild: null });
    const { world, holdUntil, first } = setup;
    // Every roll is the seeded one.
    const run = runner(setup, (day, key) => seededDraw('fall-gate', day, key));
    for (let today = first; today < holdUntil; today += 30) {
        const seen = run.thinnings.length;
        run.to(world, today);
        // The festival lasts longer than a step, so the step that sees a Thinning still finds it.
        if (run.thinnings.length > seen) assert.ok(run.table['festival@Bluewatch Village'], `a festival at the Thinning before day ${today}`);
    }
    run.to(world, holdUntil);
    const wild = run.state.standings['score:wild-swarm'];
    assert.ok(wild < 50, `the wild is ${wild} on the start date`);
    // To 30 November 612, the end of that autumn.
    for (let today = holdUntil + 30; today < holdUntil + 425; today += 30) run.to(world, today);
    run.to(world, holdUntil + 425);
    // The calendar is Gregorian without leap days, and the start date is 1 October 611.
    const dateOf = day => ({ year: 611 + Math.floor((day - holdUntil + 273) / 365), ofYear: (((day - holdUntil + 273) % 365) + 365) % 365 });
    assert.deepEqual(run.thinnings.map(([by, day]) => [by, dateOf(day).year]), [[BEFORE, 608], [BEFORE, 609], [BEFORE, 610], [THINNING, 611], [AFTER, 612]]);
    assert.equal(run.fired[THINNING], holdUntil);
    // Days 243 to 333 of the year are 1 September to 30 November.
    for (const [by, day] of run.thinnings) assert.ok(dateOf(day).ofYear >= 243 && dateOf(day).ofYear <= 333, `${by} fires in autumn (day ${day})`);
});

test('the usual autumn Thinning clears the push on the Reach and takes beasts off the wild', async () => {
    const setup = await prologue();
    const { world, first } = setup;
    // The usual Thinning's own day is the first of the season, and no other roll hits.
    const run = runner(setup, (day, key) => (key === `${BEFORE}#day` ? 0 : 0.999999));
    run.table = { 'wildzone-pushing@bluewatch-reach': { name: 'wildzone-pushing', scope: 'region', ref: 'bluewatch-reach', since: first * 1440, fadesAt: (first + 90) * 1440, by: 'story', why: 'a story line', rev: 0 } };
    run.to(world, first);
    assert.deepEqual(run.thinnings, [[BEFORE, first]]);
    assert.equal(run.table['wildzone-pushing@bluewatch-reach'], undefined);
    assert.ok(run.state.standings['score:wild-swarm'] < 90);
});

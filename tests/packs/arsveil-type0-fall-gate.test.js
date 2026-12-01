// Arsveil-Type0: Bluewatch stands at the start date. A chat that starts years early is stepped through autumn CY 611 and on with the wild at its
// worst and the fall's own rolls forced: the fall waits until 30 days after the Thinning. A chat that already holds a fall never opens the Thinning.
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
// Rolls that always hit: the pressure on the Reach and the chain that ends in the fall. Every other roll is the seeded one.
const FORCED = new Set(['t0-wild-unhunted', 't0-wild-builds', 'bw-northern-families', FALL, COMPANY]);
const draw = (day, key) => (FORCED.has(key) ? 0 : seededDraw('fall-gate', day, key));

/** The world and calendar as a chat three years early reads them, and the story day of the start date. */
async function prologue() {
    const year = JSON.parse(WORLD).content.start.date.year - PC_YEARS_EARLY;
    const host = await newHost(true, {}, undefined, WORLD);
    try {
        assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
        await host.st.loadChat([aiMessage(`<!-- ~ start CY ${year}-10-01 07:00 -->\nThe story begins.`)]);
        await host.send('Go on.', reply('Time passes.'));
        const world = readWorld((name, args) => host.sdk.query(name, args));
        // The wild starts at its worst.
        world.scores = world.scores.map(score => (score.id === 'wild-swarm' ? { ...score, start: 90 } : score));
        const holdUntil = dailyOf(host).prologue;
        const first = Math.floor(host.sdk.query('director.time').minutes / 1440);
        assert.ok(Number.isInteger(holdUntil) && holdUntil - first > 1000, 'a prologue chat, years before the start date');
        return { world, calendar: host.sdk.query('director.calendar', {}), holdUntil, first };
    } finally { host.done(); }
}

/** A run that steps `days` at a time, keeping each day an event fired on and everything that happened to Clover. */
function runner({ calendar, holdUntil }) {
    const run = { state: null, table: {}, fired: {}, clover: [] };
    run.to = (world, today, partyRegion = '') => {
        const out = runDays({ state: run.state, table: run.table, world, today, seed: 'fall-gate', draw, calendar, holdUntil, partyRegion });
        run.state = out.daily;
        run.table = out.conditions;
        for (const entry of out.report.journal) if (entry.fired) run.fired[entry.by] ??= entry.day;
        for (const list of [out.report.moves, out.report.released, out.report.deaths]) run.clover.push(...list.filter(item => JSON.stringify(item).includes('clover')));
    };
    return run;
}

test('from three years early: Bluewatch stands and Clover keeps the desk on the start date; the fall can come 30 days after the Thinning', async () => {
    const setup = await prologue();
    const { world, holdUntil, first } = setup;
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
        events: world.events.map(event => (event.id === FALL ? { ...event, requires: event.requires.filter(text => !text.startsWith(`fired:${THINNING}`)) } : event)),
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

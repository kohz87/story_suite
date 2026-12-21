// Arsveil-Type0 in a story that starts in 593 or 599: until 1 October 611 its events are news. On that day every score, power and condition is what a chat that starts
// there has, and the two go on the same; the rumour of the Open Muster, which the pack dates before the start, still opens its lore, and the late summer of 611 and the
// sealing of the Crown Keep come as news on their own days, writing facts a chat that starts on 1 October has from its first day. A chat from before the rule mark
// `prologueNews` keeps the old way. The world is read through a real host; the years are stepped by `runDays`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { loreGateHolds } from '../../modules/world/chronicle/world-daily/lore-gate.js';
import { openAsker } from '../../modules/world/chronicle/world-daily/open-ask.js';
import { partyRegionOf } from '../../modules/world/chronicle/world-daily/party-region.js';
import { overrideWorld, readWorld } from '../../modules/world/chronicle/world-daily/read-world.js';
import { runDays } from '../../modules/world/daily/step.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { agrees, chronicle, dailyOf, newHost, reply, world as snapshot } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const { content } = JSON.parse(WORLD);
const RUMOUR = 't0-muster-rumour';
const FACT = 'open-muster-rumoured';
const SEED = 'told-years';
// The two notes dated in the late summer of 611, each with its facts and its day before the start (15 August, 1 September).
const LATE = [['t0-late-summer-611', ['early-flood-611', 'depths-surge-611'], 47], ['t0-crown-keep-sealed', ['crown-keep-sealed-611'], 30]];

// The days are stepped with the places the events, templates, powers and cast name, and one of every region, so that they take seconds and not minutes.
function slim(world) {
    const named = JSON.stringify([world.events, world.templates, world.startWorld, world.powers, world.cast.map(person => [person.start, person.homeBase])]);
    const regions = new Set();
    const keep = place => [named.includes(`"${place.id}`), named.includes(place.name), !regions.has(place.region)].some(Boolean) && Boolean(regions.add(place.region));
    return { ...world, places: world.places.filter(keep) };
}

async function hostAt(date) {
    const host = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, WORLD);
    assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
    overrideWorld(slim);
    await host.st.loadChat([aiMessage(`${date ? `<!-- ~ start CY ${date} 07:00 -->\n` : ''}The story begins.`)]);
    return host;
}
const say = async (host, lines = []) => { castPlans.clear(); await host.send('Go on.', reply('Time passes.', lines)); };

/** The world and calendar a chat from `date` reads, its first day and the start date's. */
async function setup(date) {
    const host = await hostAt(date);
    try {
        await say(host);
        const { prologue, newsOnly } = dailyOf(host);
        assert.equal(newsOnly, true);
        return { world: readWorld((name, args) => host.sdk.query(name, args)), calendar: host.sdk.query('director.calendar', {}), start: prologue, first: Math.floor(host.sdk.query('director.time').minutes / 1440) };
    } finally { host.done(); }
}

function runner({ world, calendar, start }, { newsOnly = true, holdUntil = start } = {}) {
    const run = { state: null, table: {}, told: [] };
    run.to = today => {
        const out = runDays({ state: run.state, table: run.table, world, today, seed: SEED, calendar, holdUntil, newsOnly });
        Object.assign(run, { state: out.daily, table: out.conditions });
        run.told.push(...out.report.journal.filter(entry => entry.text && (entry.fired || entry.by.startsWith('template:'))));
        return run;
    };
    return run;
}
const numbers = run => ({ standings: run.state.standings, conditions: run.table });
// The step's whole state but what the rumour and the two late-summer notes left (their facts' days) and the two marks of a prologue.
const rest = ({ state }) => {
    const { prologue: _p, newsOnly: _n, events, facts, anchors, ...other } = structuredClone(state);
    const dated = [RUMOUR, ...LATE.map(([id]) => id)], late = LATE.flatMap(([, ids]) => ids);
    for (const [record, keys] of [[events, dated], [facts, [FACT, ...late]], [anchors, [`fact:${FACT}`, ...late.map(id => `fact:${id}`), ...dated.flatMap(id => [`fired:${id}`, `ended:${id}`])]]]) for (const key of keys) delete record[key];
    return { events, facts, anchors, ...other };
};

for (const date of ['593-09-01', '596-11-14', '599-10-01']) {   // (596: the opening of 0.1.22 to 0.1.24, which older cards still have)
    test(`from ${date}: the years before are told, the rumour opens, and 1 October 611 is the pack's start`, async () => {
        const at = await setup(date);
        const there = runner(at, { newsOnly: false, holdUntil: null }).to(at.start);
        const wanted = Object.fromEntries([['power', content.powers], ['score', content.scores]].flatMap(([kind, rows]) => rows.map(row => [`${kind}:${row.id}`, row.start])));
        assert.deepEqual(there.state.standings['score:wild-swarm'], wanted['score:wild-swarm']);

        const run = runner(at);
        for (let today = at.first; today < at.start - 364; today += 300) run.to(today);
        run.to(at.start - 364);
        assert.deepEqual(numbers(run), { standings: wanted, conditions: {} }, 'nothing has moved by 610');
        assert.deepEqual([run.state.facts, run.state.cast, run.state.pending, run.state.arcs], [{}, {}, undefined, undefined]);
        const years = (at.start - at.first) / 365;
        assert.ok(run.told.length > years * 20, `${run.told.length} happenings told in ${Math.round(years)} years`);
        const many = { ...runner(at), state: structuredClone(run.state), table: structuredClone(run.table) };

        // The last 364 days in one step, and week by week.
        run.to(at.start);
        let [state, table] = [many.state, many.table];
        for (let today = at.start - 357; today <= at.start; today += 7) ({ daily: state, conditions: table } = runDays({ state, table, world: at.world, today, seed: SEED, calendar: at.calendar }));
        assert.deepEqual([state, table], [run.state, run.table]);

        assert.deepEqual(numbers(run), numbers(there));
        const rumour = run.told.find(entry => entry.by === RUMOUR);
        assert.equal(rumour?.day, at.start - 242, 'on 1 February 611');
        assert.equal(run.state.facts[FACT].day, rumour.day);
        const { gate } = content.lore.find(entry => entry.id === 'muster-rumour');
        assert.deepEqual([run, there].map(each => loreGateHolds(gate, { anchors: new Set(Object.keys(each.state.anchors)), places: content.places })), [true, false]);
        for (const [id, facts, before] of LATE) {
            assert.deepEqual(run.told.filter(entry => entry.by === id).map(entry => entry.day), [at.start - before], id);
            for (const fact of facts) assert.deepEqual([run.state.facts[fact].day, there.state.facts[fact].day], [at.start - before, at.start], fact);
            assert.equal(there.state.events[id].state, 'eligible', `${id}: a chat that starts on the start date has its facts and never hears it`);
        }

        // From here the two are one story.
        for (const days of [1, 45, 120]) {
            assert.deepEqual([rest(run), run.table], [rest(there), there.table]);
            for (const each of [run, there]) each.to(at.start + days);
        }
        assert.deepEqual([rest(run), run.table], [rest(there), there.table]);
        assert.equal(run.told.filter(entry => entry.by === RUMOUR).length, 1);
        for (const [id, facts] of LATE) {
            assert.deepEqual([there.state.events[id].state, Object.keys(there.state.anchors).filter(key => key.endsWith(`:${id}`))], ['eligible', []], `${id} never comes`);
            for (const fact of facts) assert.equal(there.state.facts[fact].text, '', `${fact}: no news text`);
        }
    });
}

test('a chat from before the mark keeps what its events did', async () => {
    const at = await setup('608-10-01');
    const old = runner(at, { newsOnly: false });
    for (let today = at.first; today < at.start; today += 300) old.to(today);
    old.to(at.start);
    assert.equal('newsOnly' in old.state, false);
    assert.ok(Object.keys(old.state.anchors).some(key => key.startsWith('fired:') && key !== `fired:${RUMOUR}`));
    const start = runner(at, { newsOnly: false, holdUntil: null }).to(at.start);
    assert.notDeepEqual(old.state.standings, start.state.standings);
});

test('on a host: one skip of 364 days onto the start date, swiped, read again, deleted and reloaded; no call is made for the days before; an unmarked chat is as it was', async t => {
    const asked = [];
    t.mock.method(openAsker, 'kick', (_view, _input, slots) => { asked.push(...slots); return 0; });
    const plain = text => text.replace(/"rev":\d+,?/g, '');
    const bare = table => Object.fromEntries(Object.entries(table).map(([key, { rev: _rev, ...entry }]) => [key, entry]));
    const host = await hostAt('610-10-02');
    try {
        await say(host);
        const { prologue: start, seed } = dailyOf(host);
        // What the first step of a chat with this seed gives on the start date itself.
        const query = (name, args) => host.sdk.query(name, args);
        const there = runDays({ world: readWorld(query), today: start, seed, calendar: query('director.calendar', {}), partyRegion: partyRegionOf(query) });
        assert.deepEqual([asked.filter(slot => slot.day < start), dailyOf(host).pending], [[], undefined]);
        await say(host, ['! time +364d']);
        const same = label => {
            assert.equal(dailyOf(host).day, start, label);
            assert.deepEqual([dailyOf(host).standings, bare(chronicle(host).conditions)], [there.daily.standings, bare(there.conditions)], label);
            assert.ok(dailyOf(host).facts[FACT], label);
        };
        same('the start date');
        assert.ok(host.sdk.query('chronicle.events').filter(event => event.by?.startsWith('event:world.')).length > 10, 'the year before is in the news');
        assert.deepEqual(asked.filter(slot => slot.day < start), []);
        const live = plain(snapshot(host));
        await host.swipe(reply('Again.', ['! time +364d']));
        assert.equal(plain(snapshot(host)), live, 'a swipe');
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(plain(snapshot(host)), live, 'a Re-read');
        await agrees(host, 'the start date');
        await host.st.deleteMessage(host.ctx.chat.length - 1);
        assert.deepEqual([Number.isInteger(dailyOf(host).held), chronicle(host).conditions ?? {}], [true, {}]);
        await agrees(host, 'deleted');
        await say(host, ['! time +364d']);
        same('reached again');
        // The first stepped reply deleted: the chat is still one whose early days are only told.
        await say(host, ['! time +1d']);
        await host.st.deleteMessage(2);
        assert.equal(dailyOf(host).newsOnly, true);
        assert.deepEqual(host.store.problems(), []);
        await agrees(host, 'first step deleted');
    } finally { host.done(); }

    const old = await hostAt('610-10-02');
    try {
        const restore = unmarked(old, 'prologueNews');
        await say(old);
        restore();
        await say(old, ['! time +364d']);
        assert.deepEqual(['newsOnly' in dailyOf(old), Number.isInteger(dailyOf(old).prologue)], [false, true]);
        assert.ok(Object.keys(dailyOf(old).anchors).filter(key => key.startsWith('fired:')).length > 5, 'what came before the start still counts');
        await agrees(old, 'unmarked');
    } finally { old.done(); }
});

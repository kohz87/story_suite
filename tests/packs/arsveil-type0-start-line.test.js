// The shipped Arsveil-Type0 world with the Ersveil game on a real host, a chat that opens with a CY 599 Hulkrow greeting: the story starts there and then,
// nobody of the Guild's village is met or visited, the start world waits for 1 October CY 611, and replay keeps it all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { buildCard } from '../../packs/card-build.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { partyRegionOf } from '../../modules/world/chronicle/world-daily/party-region.js';
import { agrees, chronicle, dailyOf, newHost, reply } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const written = JSON.parse(WORLD).content;
const HULKROW = 'Thousand Sails / Hulkrow';
const GREETING = '<!-- ~ start CY 599-10-01 07:00 | place: Thousand Sails / Hulkrow -->\nYears before the frontier. Morning comes to Hulkrow.';

const say = async (host, lines = []) => { castPlans.clear(); await host.send('Go on.', reply('Time passes.', lines)); };

test('a CY 599 Hulkrow greeting on the shipped pack, from the first reply to the pack\'s start date', async () => {
    const host = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, WORLD);
    try {
        const game = await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
        assert.equal(game.ok, true, JSON.stringify(game.errors));
        await host.st.loadChat([aiMessage(GREETING)]);
        await say(host);
        const parts = host.sdk.query('director.time').parts;
        assert.deepEqual([parts.year, parts.month, parts.day], [599, 10, 1]);
        assert.match(host.sdk.query('director.time').text, /599.*CY|CY.*599/);
        assert.equal(host.sdk.query('scene.place').name, HULKROW);
        assert.deepEqual(host.turn.problems().filter(item => item.code.startsWith('START_')), []);
        const visited = host.sdk.query('atlas.places', { discovered: true }).map(place => place.name);
        assert.ok(visited.includes(HULKROW) && !visited.includes('Bluewatch Village / Guild Office'), visited.join());
        const homes = new Map(written.cast.map(entry => [entry.id, entry.start?.place]));
        for (const [key, person] of Object.entries(host.head().domains.cast.people)) if (person.met) assert.notEqual(homes.get(key.split(':')[1]), 'bluewatch-village-guild-office', key);
        assert.equal(partyRegionOf((name, args) => host.sdk.query(name, args), host.head()), 'confederacy-heartland');
        assert.equal(host.head().domains.cast.prologue, true);
        assert.deepEqual(host.sdk.query('director.cast.unborn', { names: ['Merisande', 'Nasai'] }), ['Merisande', 'Nasai'], 'the cast waits for 611');
        const sent = JSON.stringify([host.st.requests, host.st.promptLog]);
        assert.doesNotMatch(sent, /~ start/);
        const startWorld = () => written.start.world.facts.filter(id => dailyOf(host).facts[id]);
        assert.deepEqual(startWorld(), [], 'the start world waits');
        // Only the start world sets this one (a festival may already be there: the usual autumn Thinning).
        assert.equal(Object.keys(chronicle(host).conditions ?? {}).includes('guild-stretched@bluewatch-reach'), false);
        const startDay = dailyOf(host).held;
        const today = () => Math.floor(host.sdk.query('director.time').minutes / 1440);
        while (startDay - today() > 0) await say(host, [`! time +${Math.min(3650, startDay - today())}d`]);
        assert.deepEqual(startWorld(), written.start.world.facts);
        assert.equal(dailyOf(host).facts['thinning-open'].day, startDay, 'as of the start date');
        assert.equal(dailyOf(host).facts['early-flood-611'].day, startDay - 47, 'on 15 August 611, by the late summer of 611');
        for (const key of ['wildzone-pushing@bluewatch-reach', 'guild-stretched@bluewatch-reach', 'festival@Bluewatch Village']) assert.ok(chronicle(host).conditions[key], key);
        const now = host.sdk.query('director.time').parts;
        assert.deepEqual([now.year, now.month, now.day], [611, 10, 1]);
        assert.deepEqual(host.sdk.query('director.cast.unborn', { names: ['Merisande', 'Nasai'] }), []);
        await agrees(host, 'the 599 Hulkrow chat');
    } finally { host.done(); }
});

test('the card\'s first opening puts the reader at the fowlers\' camp itself, a short walk from Marshledger', async () => {
    const host = await newHost(true, {}, {}, WORLD);
    try {
        const game = await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
        assert.equal(game.ok, true, JSON.stringify(game.errors));
        await host.st.loadChat([aiMessage(JSON.parse(buildCard(JSON.parse(WORLD)).json).data.first_mes)]);
        await say(host);
        assert.equal(host.sdk.query('scene.place').name, "Fowlers' Camp");
        assert.deepEqual(host.turn.problems().filter(item => item.code.startsWith('START_')), []);
        const visited = host.sdk.query('atlas.places', { discovered: true }).map(place => place.name);
        assert.ok(visited.includes("Fowlers' Camp") && !visited.includes('Marshledger'), visited.join());
        assert.equal(partyRegionOf((name, args) => host.sdk.query(name, args), host.head()), 'ledger-locks');
        await agrees(host, 'the camp opening');
    } finally { host.done(); }
});

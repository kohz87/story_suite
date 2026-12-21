// The shipped Arsveil-Type0 world in a story that starts years before 1 October 611: the great one-off troubles of 611 wait for that day, the Emperor's secret
// stays shut until the Crown Keep is sealed in September 611, and the note on late summer 611 never takes the room of a rarer hidden entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { castPlans } from '../../modules/cast/cast/index.js';
import { loreGateHolds } from '../../modules/world/chronicle/world-daily/lore-gate.js';
import { knownAnchors } from '../../modules/world/chronicle/world-daily/learned.js';
import { buildCard } from '../../packs/card-build.js';
import { greetingOf, reply } from '../modules/time/start-line/start.helpers.js';
import { dailyOf, newHost } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const { content } = JSON.parse(WORLD);
const CARD = JSON.parse(buildCard(JSON.parse(WORLD)).json).data;
// Held: the one-offs that count from the world's start or ask for it. The rumour of the Muster and the two notes of late summer 611 are the ones that come before.
// (599 and 596 were openings of the pack to 0.1.21 and to 0.1.24: cards made then still have them)
const YEARS = [[599, '<!-- ~ start CY 599-10-01 07:00 | place: Thousand Sails / Hulkrow -->\nMorning comes to Hulkrow.'], [596, '<!-- ~ start CY 596-11-14 02:00 | place: Thousand Sails / Hulkrow -->\nThe dead-cart stopped coming.'], [593, CARD.alternate_greetings[0]]];
const held = event => event.window?.after === 'start' || (event.requires ?? []).includes('start');
const TROUBLES = content.worldEvents.filter(event => event.kind === 'one-off' && held(event));

test('every one-off waits for the world\'s start, for another event or for something the reader did; only the Muster\'s rumour and late summer 611 come before', () => {
    const waits = event => /"start|fired:|stage:|fact:pc-/.test(JSON.stringify([event.requires, event.requires_any, event.window]));
    assert.deepEqual(content.worldEvents.filter(event => event.kind === 'one-off' && !waits(event)).map(event => event.id), ['t0-muster-rumour', 't0-late-summer-611', 't0-crown-keep-sealed']);
    for (const id of ['hm-vanish', 'bells-open', 'cough-arrives', 'ledger-sinks', 'north-hornwake-camp']) assert.ok(TROUBLES.some(event => event.id === id), id);
});

for (const [year, opening] of YEARS) {
    test(`a story from ${year}: four years on, none of the troubles of 611 has come and the Emperor's chamber is shut`, async () => {
        const h = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, WORLD);
        try {
            await h.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
            await h.st.loadChat([greetingOf(CARD.first_mes, opening)]);
            await h.st.swipeTo(0, 1);
            const say = async lines => { castPlans.clear(); await h.send('Go on.', reply('Time passes.', lines)); };
            await say(['~ place Highmark Capital / Crown Keep']);
            assert.equal(h.sdk.query('director.time').parts.year, year);
            for (let i = 0; i < 4; i += 1) await say(['! time +365d']);
            await say([]);
            const { events } = dailyOf(h);
            assert.deepEqual(TROUBLES.filter(event => Number.isInteger(events[event.id]?.fired)).map(event => event.id), []);
            const prompt = h.st.requests.at(-1).chat.map(message => message.content).join('\n');
            assert.doesNotMatch(prompt, /Veil necromancy|empty throne|The Emperor's Chamber/);
            // (this host's 8k context leaves no room for optional lore lines, so the ledger says it: none of the entries of 611 has opened)
            const opened = [...knownAnchors(h.head().domains.chronicle)].filter(key => key.startsWith('opened:lore/'));
            assert.deepEqual(opened.filter(key => /emperors-chamber|crown-keep-closed|late-summer-611|open-muster/.test(key)), []);
        } finally { h.done(); }
    });
}

test('the Emperor\'s chamber opens at the Crown Keep once the Keep has been sealed in 611, or to whoever knows its last visitor', () => {
    const { gate } = content.lore.find(entry => entry.id === 'emperors-chamber');
    const holds = (facts, place) => loreGateHolds(gate, { anchors: new Set(facts), place, places: content.places });
    assert.equal(holds([], 'Highmark Capital / Crown Keep'), false);
    assert.equal(holds(['fact:crown-keep-sealed-611'], 'Highmark Capital / Crown Keep'), true);
    assert.equal(holds(['fact:crown-keep-sealed-611'], 'Bluewatch Village'), false);
    assert.equal(holds(['fact:early-flood-611'], 'Highmark Capital / Crown Keep'), false);
    assert.ok(content.start.world.facts.includes('crown-keep-sealed-611'), 'a story that starts on the start date has it from the first day');
    assert.equal(holds(['fact:emperor-last-visitor'], 'Bluewatch Village'), true);
});

test('late summer 611 is the last hidden entry, so it only fills room the others leave', () => {
    assert.equal(content.lore.filter(entry => entry.hidden).at(-1).id, 'late-summer-611');
});

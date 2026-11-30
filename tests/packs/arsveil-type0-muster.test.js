// Arsveil-Type0's Open Muster on a real host with the shipped world and game packs: in a chat that starts a year early the rumour comes on 1 February CY 611 and reaches
// the party far from Bluewatch; a chat that starts on the start date never hears it. Both hidden entries stay closed until their gates hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { openLore } from '../../modules/world/chronicle/world-daily/lore-gate.js';
import { knownAnchors } from '../../modules/world/chronicle/world-daily/learned.js';
import { agrees, chronicle, dailyOf, dailyReceipts, newHost, reply } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const written = JSON.parse(WORLD);
const RUMOUR = 't0-muster-rumour';
const ENTRIES = ['open-muster', 'muster-rumour'];
const FAR = 'Highmark Capital';
const OFFICE = 'Bluewatch Village / Guild Office';

async function chat(years) {
    const host = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 90 } } }, WORLD);
    const game = await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
    assert.equal(game.ok, true, JSON.stringify(game.errors));
    await host.st.loadChat([aiMessage(years ? `<!-- ~ start CY ${written.content.start.date.year - years}-10-01 07:00 -->\nThe story begins.` : 'The story begins.')]);
    return host;
}
const say = async (host, lines = []) => { castPlans.clear(); await host.send('Go on.', reply('Time passes.', lines)); };
const today = host => Math.floor(host.sdk.query('director.time').minutes / 1440);
const open = host => {
    const anchors = knownAnchors(chronicle(host));
    return openLore(written.content.lore, { anchors, place: host.sdk.query('scene.place').name, places: written.content.places })
        .map(entry => entry.id).filter(id => ENTRIES.includes(id)).sort();
};
const rumourNews = (host, place, now) => host.sdk.query('world.heardHere', { place, now }).filter(news => news.by === `event:world.${RUMOUR}`);
const cards = host => dailyReceipts(host).map(entry => entry.receipt.summary ?? '').join('\n');
const fact = host => dailyOf(host)?.facts?.['open-muster-rumoured'] ?? null;

test('a chat a year early: the rumour comes in early CY 611, is news far from Bluewatch, and each hidden entry opens at its gate', async () => {
    const host = await chat(1);
    try {
        await say(host);
        assert.equal(host.sdk.query('scene.place').name, OFFICE, 'a prologue chat is given the start place too');
        await say(host, [`~ place ${FAR}`]);
        const startDay = today(host);
        assert.equal(fact(host), null);
        assert.deepEqual(open(host), []);
        // 1 October 610 to 1 February 611 is 123 days: nothing the day before.
        await say(host, ['! time +90d']);
        await say(host, [`! time +${startDay + 122 - today(host)}d`]);
        assert.equal(fact(host), null, 'not on 31 January');
        assert.deepEqual(open(host), []);
        await say(host, ['! time +1d']);
        assert.equal(fact(host)?.day, startDay + 123, 'on 1 February');
        assert.deepEqual(open(host), ['muster-rumour']);
        // What places will have heard is asked now, before the clock moves. The world's seed is drawn at random and the chronicle
        // keeps only its newest resolved entries: a long skip can write enough newer ones to drop the rumour.
        const now = host.sdk.query('director.time').minutes;
        const heard = rumourNews(host, FAR, now + 90 * 1440);
        assert.equal(heard.length, 1, 'heard far from Bluewatch');
        assert.equal(heard[0].tag, 'rumour', 'a minor happening far away is heard as rumour');
        assert.match(heard[0].summary, /Word runs down the rivers/);
        // From every region of the map before the autumn it speaks of. Not within 90 days: a drawn plague that slows a road does not fit in that.
        const autumn = now + 240 * 1440;
        const regions = new Map(written.content.places.map(place => [place.region, place.name]));
        assert.deepEqual([...regions.values()].filter(place => !rumourNews(host, place, autumn).length), []);
        await say(host, ['! time +90d']);
        assert.equal(host.sdk.query('chronicle.events').filter(event => event.by === 'event:world.bw-thinning-opens').length, 0);
        await say(host, ['! time +90d']);
        await say(host, ['! time +90d']);
        assert.deepEqual(open(host), [...ENTRIES].sort(), 'after the start date the Muster is open too');
        assert.equal(dailyOf(host).events['bw-thinning-opens'].state, 'ended');
        assert.deepEqual(host.store.problems(), []);
        await agrees(host, 'prologue with the rumour');
    } finally { host.done(); }
});

test('a chat on the start date: no rumour fires, shows on a card or reaches anyone, then or a year on; the Muster itself is open', async () => {
    const host = await chat(0);
    try {
        await say(host);
        assert.deepEqual(open(host), ['open-muster']);
        for (let n = 0; n < 6; n += 1) await say(host, ['! time +90d']);
        assert.equal(fact(host), null);
        assert.equal(dailyOf(host).events[RUMOUR].fired, undefined);
        assert.ok(['dormant', 'eligible'].includes(dailyOf(host).events[RUMOUR].state), 'neither lapsed nor replaced');
        assert.deepEqual(rumourNews(host, FAR), []);
        assert.deepEqual(rumourNews(host, 'Bluewatch Village'), []);
        assert.doesNotMatch(cards(host), /Word (runs|has run)|draw runaways/);
        assert.deepEqual(open(host), ['open-muster']);
        // At a place no pack names, the news is still heard as at the last map place.
        const heard = () => host.sdk.query('world.heardHere', {}).map(news => `${news.id} ${news.tag} ${news.via} ${news.arrivesAt}`);
        const atOffice = heard();
        assert.ok(atOffice.length > 0);
        await say(host, ['~ place A Roadside Camp']);
        assert.equal(host.sdk.query('scene.place').name, 'Roadside Camp');
        assert.equal(host.sdk.query('atlas.anchor', {}).via, 'last');
        assert.deepEqual(heard(), atOffice);
        await agrees(host, 'start date, off the map');
    } finally { host.done(); }
});

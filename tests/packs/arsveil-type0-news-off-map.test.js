// World news in a shipped Arsveil-Type0 chat on the start date, at a place with no usable map position (an invented region, an unknown name, no region):
// it is heard as at the last map place the story was at, in the query, on the News card and in the world note. Ids, tags and times only are compared.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { worldNote } from '../../modules/world/chronicle/world-note.js';
import { knownNews } from '../../modules/world/world/known.js';
import { agrees, newHost, reply } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const MAP = 'Highmark Capital';
const say = async (host, lines = []) => { castPlans.clear(); await host.send('Go on.', reply('Time passes.', lines)); };
const clock = host => host.sdk.query('director.time').minutes;
const heard = (host, args = {}) => host.sdk.query('world.heardHere', args).map(news => `${news.id} ${news.tag} ${news.via} ${news.arrivesAt} ${news.news} ${news.place}`);
const viewOf = host => ({ state: host.head(), query: (name, args) => host.sdk.query(name, args), feature: id => host.features.on(id), settings: () => host.sdk.settings('story-director') });
// The note's news line only: the conditions and today's happening belong to the real scene.
const noteNews = host => worldNote(viewOf(host)).flatMap(line => (typeof line === 'string' ? line : line.text).split('\n')).filter(line => line.startsWith('News that has reached here:'));
// The card's `where` names the real scene, so it is left out.
const card = host => knownNews(host.head(), viewOf(host)).filter(item => item.kind === 'world')
    .map(item => [item.id, item.place, item.state, ...item.heard.map(stamp => `${stamp.when} ${stamp.from}`)].join(' '));
const sample = host => ({ clock: clock(host), heard: heard(host), note: noteNews(host), card: card(host) });

test('start date: a place with no usable map position hears what the last map place hears', async () => {
    const host = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 90 } } }, read('arsveil-type0'));
    try {
        const game = await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
        assert.equal(game.ok, true, JSON.stringify(game.errors));
        await host.st.loadChat([aiMessage('The story begins.')]);
        await say(host);
        await say(host, ['! time +90d']);
        await say(host, [`~ place ${MAP}`]);
        await say(host, ['! time +90d']);
        const atMap = heard(host);
        assert.ok(atMap.length > 0);
        assert.deepEqual(heard(host, { place: 'Nowhere At All' }), atMap, 'an unknown name, asked for');
        assert.deepEqual(heard(host, { place: '' }), atMap);
        for (const line of ['~ place Nowhere Hollow | region: Unknown Wastes', '~ place Nameless Shack | region:']) {
            // Right after the move, then one reply later (the atlas has the place by then).
            for (const lines of [[line], []]) {
                await say(host, lines);
                const here = sample(host);
                assert.deepEqual(here.heard, heard(host, { place: MAP }), `${line}: heard`);
                // The same state seen at the map place: only the scene's name differs.
                const back = structuredClone(host.head());
                back.domains.scene.place = { ...back.domains.scene.place, name: MAP, region: '' };
                const at = { ...viewOf(host), state: back, query: (name, args = {}) => {
                    if (name === 'scene.place') return { ...back.domains.scene.place };
                    if (name === 'world.heardHere') return host.sdk.query(name, { place: MAP, ...args });
                    return host.sdk.query(name, args);
                } };
                assert.deepEqual(here.card, card({ ...host, head: () => back, sdk: { query: at.query, settings: host.sdk.settings } }), `${line}: card`);
                assert.deepEqual(here.note, noteNews({ ...host, head: () => back, sdk: { query: at.query, settings: host.sdk.settings } }), `${line}: note`);
                assert.equal(here.note.length, 1, 'there is a news line to compare');
            }
        }
        await agrees(host, 'off the map');
        await say(host, [`~ place ${MAP}`]);
        assert.deepEqual(heard(host), heard(host, { place: 'Nowhere At All' }), 'back at the map place, which is the last one');
        for (const news of atMap) assert.ok(heard(host).some(now => now.split(' ')[0] === news.split(' ')[0]), 'nothing heard there is lost');
    } finally { host.done(); }
});

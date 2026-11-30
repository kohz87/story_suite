// World news while the chat is nowhere on the map (no start place): nothing counts as heard, not before the first place and not at a place no pack names; the story's own
// world lines stay. Once the story reaches a map place, each happening arrives by courier from where it happened, so what is already due is heard at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildGeo } from '../../../../modules/world/daily/geo.js';
import { newsPlace } from '../../../../modules/world/world/news-place.js';
import { heardHere, newsAt } from '../../../../modules/world/world/news.js';
import { knownNews } from '../../../../modules/world/world/known.js';
import { agrees, newHost, reply } from '../daily/daily-host.helpers.js';
import { hostFor } from './helpers.js';
import { clockAt, makeState, sceneAt } from '../chronicle/helpers/fake-ctx.js';

const DAY = 1440;

// The helper's pack has two places in one region, no route and no start place. A minor happening (heard everywhere), on the first day.
const SPEC = {
    realms: [{ name: 'March Realm', regions: ['The March'] }],
    events: [{ id: 'word', kind: 'one-off', certainty: 'set-in-motion', severity: 'minor', reach: 'world', where: ['Bluewatch'], window: { after: 'start', within: '1 day' }, ends_when: { for: '90 days' }, summary: 'Word runs from Bluewatch.' }],
};
const WORD = 'event:world.word';
const say = (host, lines) => host.send('Go on.', reply('The day passes.', lines));
const heard = (host, args = {}) => host.sdk.query('world.heardHere', args);
const word = (host, args = {}) => heard(host, args).filter(news => news.by === WORD);
const entry = host => host.sdk.query('chronicle.events').find(event => event.by === WORD);
const tools = host => ({ query: (name, args) => host.sdk.query(name, args), feature: id => host.features.on(id), settings: () => host.sdk.settings('story-director') });
const journal = host => knownNews(host.head(), tools(host)).map(item => item.name);

test('no place yet, then an off-map place: held; at a map place the news comes by courier from where it happened', async () => {
    const host = await newHost(true, SPEC);
    try {
        await say(host, ['~ time June 3, 1200, 08:00 am']);
        await say(host, ['! time +1h', '+ world Tolls raised — the gate toll doubles | state: ongoing']);
        await say(host, ['! time +1d']);
        assert.ok(entry(host), 'the happening has fired');
        assert.equal(host.sdk.query('scene.place').name, '');
        assert.deepEqual(word(host), [], 'no place yet: nothing is heard');
        assert.equal(host.sdk.query('world.newsAt', { entryId: entry(host).id }), null);
        assert.ok(journal(host).some(name => name.startsWith('Tolls raised')), 'the story\'s own world line is still news');
        assert.ok(!journal(host).includes(entry(host).name));

        await say(host, ['~ place A Roadside Camp']);
        await say(host, ['! time +10d']);
        assert.equal(host.sdk.query('scene.place').name, 'Roadside Camp');
        assert.deepEqual(word(host), [], 'off the map, with no map place before it: still held, however long');

        await say(host, ['~ place Highmark']);
        const [news] = word(host);
        assert.deepEqual([news?.tag, news?.via, news?.days], ['fact', 'tier', 1], 'one day by courier, long past, so heard on arrival');
        assert.equal(news.arrivesAt, entry(host).since + DAY, 'counted from when it happened, not from when the story got there');
        assert.ok(journal(host).includes(entry(host).name));

        // Off the map again: a map place is known now, so nothing is taken back.
        await say(host, ['~ place A Roadside Camp']);
        assert.equal(word(host).length, 1);
        await agrees(host, 'held news');
    } finally { host.done(); }
});

test('a map place reached before the courier: the news waits its courier time', async () => {
    const host = await newHost(true, SPEC);
    try {
        await say(host, ['~ time June 3, 1200, 08:00 am']);
        for (let n = 0; n < 3 && !entry(host); n += 1) await say(host, ['! time +1d']);
        await say(host, ['~ place Highmark']);
        const due = entry(host).since + DAY;
        const now = host.sdk.query('director.time').minutes;
        assert.ok(now < due, 'the courier is still on the road');
        assert.deepEqual(word(host), []);
        await say(host, ['! time +1d']);
        assert.equal(word(host)[0]?.arrivesAt, due);
        await agrees(host, 'courier after the hold');
    } finally { host.done(); }
});

test('a pack\'s legacy event is held with no map place, and comes by courier once there is one', () => {
    const at = (place, day) => {
        const state = structuredClone(sceneAt(clockAt(makeState({ minutes: DAY }), day * DAY), place));
        state.domains.chronicle.events.ev_p0000001 = { id: 'ev_p0000001', name: 'The board', summary: 'A notice goes up.', state: 'ongoing', since: DAY, updated: DAY, place: 'Bluewatch', factions: [], aka: [], rev: 1, by: 'event:pack.demo/board' };
        return { state, tools: hostFor(state) };
    };
    for (const place of ['', 'A Roadside Camp']) {
        const { state, tools } = at(place, 90);
        assert.deepEqual(heardHere(state, {}, tools), [], `held at "${place}"`);
        assert.equal(newsAt(state, { entryId: 'ev_p0000001' }, tools), null);
    }
    const early = at('Hollin', 1);
    assert.deepEqual(heardHere(early.state, {}, early.tools), [], 'the courier is still on the road');
    assert.ok(newsAt(early.state, { entryId: 'ev_p0000001' }, early.tools).arrivesAt > DAY, 'not held at a map place: on its way');
    const late = at('Hollin', 90);
    assert.deepEqual(heardHere(late.state, {}, late.tools).map(news => news.tag), ['fact']);
});

test('with no usable map position, news is heard as at the last map place; held with none; a pack with no map holds nothing', () => {
    const geo = buildGeo({ places: [{ name: 'Highmark', region: 'The March' }] });
    const tools = last => ({ query: name => (name === 'atlas.lastMapPlace' ? last : null) });
    const been = tools({ name: 'Highmark', region: 'The March' });
    for (const here of ['', 'A Roadside Camp', 'Unknown Wastes']) {
        assert.deepEqual(newsPlace(geo, been, here), { place: 'Highmark', held: false }, here);
        assert.deepEqual(newsPlace(geo, tools(null), here), { place: here, held: true }, here);
    }
    // A map place and a map region are usable as they are.
    for (const here of ['Highmark', 'The March']) assert.deepEqual(newsPlace(geo, tools(null), here), { place: here, held: false }, here);
    assert.deepEqual(newsPlace(buildGeo({}), tools(null), ''), { place: '', held: false }, 'a pack with no map holds nothing');
});

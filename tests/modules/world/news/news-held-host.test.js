// World news while the chat is nowhere on the map (no start place): nothing counts as heard, not before the first place and not at a place no pack names; the story's own
// world lines stay. Once the story reaches a map place, each happening arrives by courier from where it happened, so what is already due is heard at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildGeo } from '../../../../modules/world/daily/geo.js';
import { newsHeld } from '../../../../modules/world/world/news-held.js';
import { knownNews } from '../../../../modules/world/world/known.js';
import { agrees, newHost, reply } from '../daily/daily-host.helpers.js';

// The helper's pack has two places in one region, no route and no start place. A minor happening (heard everywhere), on the first day.
const SPEC = {
    realms: [{ name: 'March Realm', regions: ['The March'] }],
    events: [{ id: 'word', kind: 'one-off', certainty: 'set-in-motion', severity: 'minor', reach: 'world', where: ['Bluewatch'], window: { after: 'start', within: '1 day' }, ends_when: { for: '90 days' }, summary: 'Word runs from Bluewatch.' }],
};
const DAY = 1440;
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

test('no place at all is held even when the atlas has a map place; an off-map place is not, once one was visited', () => {
    const geo = buildGeo({ places: [{ name: 'Highmark', region: 'The March' }] });
    const tools = visited => ({ query: name => (name === 'atlas.places' ? visited : null) });
    const been = tools([{ name: 'Highmark' }]);
    assert.equal(newsHeld(geo, been, ''), true);
    assert.equal(newsHeld(geo, been, 'Highmark'), false);
    assert.equal(newsHeld(geo, been, 'A Roadside Camp'), false);
    assert.equal(newsHeld(geo, tools([]), 'A Roadside Camp'), true);
    assert.equal(newsHeld(buildGeo({}), tools([]), ''), false, 'a pack with no map holds nothing');
});

// A pack with only major happenings (no minor one), two regions and no start place: a place with no usable map position hears as at the last map place
// the story was at; a place known only through a sub-place counts as its map parent; a chat that never had a map place stays held.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { agrees, newHost, reply } from '../daily/daily-host.helpers.js';

const PACK = JSON.stringify({
    id: 'two-regions', version: '1.0.0', name: 'Two regions', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: { places: [{ name: 'Highmark', region: 'The March', x: 0, y: 0, kind: 'town' }, { name: 'Farport', region: 'The Coast', x: 90, y: 90, kind: 'town' }] },
});
const happening = (id, reach) => ({ id, kind: 'one-off', certainty: 'set-in-motion', severity: 'major', reach, where: ['Farport'], window: { after: 'start', within: '1 day' }, ends_when: { for: '200 days' }, summary: `Word of ${id}.` });
const SPEC = { realms: [{ name: 'One Realm', regions: ['The March', 'The Coast'] }], events: [happening('wide', 'world'), happening('near', 'local')] };
const say = (host, lines = []) => host.send('Go on.', reply('The day passes.', lines));
const heard = (host, args = {}) => host.sdk.query('world.heardHere', args).map(news => `${news.by} ${news.tag} ${news.via} ${news.arrivesAt}`).sort();
const begin = async host => {
    await say(host, ['~ time June 3, 1200, 08:00 am']);
    await say(host, ['! time +1h']);
    await say(host, ['! time +1d']);
};

test('after a map place, an unknown region, an unknown name and a place with no region hear as there', async () => {
    const host = await newHost(true, SPEC, undefined, PACK);
    try {
        await begin(host);
        await say(host, ['~ place Highmark']);
        await say(host, ['! time +40d']);
        const atMap = heard(host);
        assert.equal(atMap.length, 1, 'the local happening far away is not heard');
        assert.deepEqual(heard(host, { place: 'Nowhere At All' }), atMap);
        const wide = host.sdk.query('chronicle.events').find(event => event.by === 'event:world.wide');
        assert.deepEqual(host.sdk.query('world.newsAt', { entryId: wide.id, place: 'Nowhere At All' }), host.sdk.query('world.newsAt', { entryId: wide.id, place: 'Highmark' }));
        for (const line of ['~ place Nowhere Hollow | region: Unknown Wastes', '~ place Nameless Shack | region:']) {
            await say(host, [line]);
            assert.deepEqual(heard(host), atMap, `${line}: right after the move`);
            await say(host);
            assert.deepEqual(heard(host), atMap, `${line}: a reply later`);
        }
        // A known place hears as itself.
        assert.equal(heard(host, { place: 'Farport' }).length, 2);
        await say(host, ['~ place Highmark']);
        assert.deepEqual(heard(host), atMap);
        await agrees(host, 'off the map after a map place');
    } finally { host.done(); }
});

for (const sub of ['Highmark / The Inn', 'The Old Mill in Highmark']) {
    test(`a chat that knew a map place only through ${sub} hears from its parent`, async () => {
        const host = await newHost(true, SPEC, undefined, PACK);
        try {
            await begin(host);
            await say(host, [`~ place ${sub}`]);
            await say(host);
            await say(host, ['~ place A Roadside Camp | region:']);
            await say(host, ['! time +40d']);
            assert.ok(!host.sdk.query('atlas.places', { discovered: true }).some(place => place.name === 'Highmark'), 'the parent itself was never visited');
            const atParent = heard(host, { place: 'Highmark' });
            assert.equal(atParent.length, 1);
            assert.deepEqual(heard(host), atParent);
            await agrees(host, 'sub-place only');
        } finally { host.done(); }
    });
}

test('a chat that never had a map place stays held, whatever the place is called', async () => {
    const host = await newHost(true, SPEC, undefined, PACK);
    try {
        await begin(host);
        for (const line of ['~ place Nowhere Hollow | region: Unknown Wastes', '~ place Nameless Shack | region:']) {
            await say(host, [line]);
            await say(host, ['! time +20d']);
            assert.deepEqual(heard(host), [], line);
            assert.deepEqual(heard(host, { place: 'Nowhere At All' }), []);
        }
        await agrees(host, 'never on the map');
    } finally { host.done(); }
});

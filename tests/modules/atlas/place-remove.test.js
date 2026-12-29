// Removing a place the story made from the map (atlas.remove; owner, 29 Dec): what goes with it, what stays and why, and live == rebuild.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';

const said = (text, ...lines) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);

async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    const same = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, same };
}
const on = (host, name) => host.sdk.query('atlas.view', {}).places.find(place => place.name === name);
const remove = (host, place) => host.sdk.command('atlas.remove', { place });

test('a place the story made leaves the map with its names and ways; the party\'s own, one with places in it and a pack\'s stay', async t => {
    const { host, same } = await begin(t);
    await host.send('On.', said('A town.', '~ place Newtown / Old Inn | kind: building | region: Lakeshire'));
    await host.send('In.', said('Warm.'));
    const inn = await remove(host, 'Newtown / Old Inn');
    assert.equal(inn.ok, false);
    assert.match(inn.message, /You are at Newtown \/ Old Inn now/);
    assert.equal(on(host, 'Newtown / Old Inn').removable, undefined);

    await host.send('Away.', said('The village.', '~ place Bluewatch Village', '+ route Newtown — Bluewatch Village | days: 2'));
    await host.send('Rest.', said('Night.'));
    const town = await remove(host, on(host, 'Newtown').id);
    assert.match(town.message, /Other places still sit in Newtown: Newtown \/ Old Inn/);
    assert.match((await remove(host, 'Bluewatch Village')).message, /belongs to your world pack/);
    assert.match((await remove(host, on(host, 'Wolfmere Outpost').id)).message, /belongs to your world pack/);
    assert.equal((await remove(host, 'Nowhere')).ok, false);
    assert.deepEqual([on(host, 'Newtown').removable, on(host, 'Bluewatch Village').removable, on(host, 'Wolfmere Outpost').removable], [true, undefined, undefined]);

    const { id } = on(host, 'Newtown');
    assert.equal((await host.sdk.command('atlas.edit', { place: id, name: 'Newton' })).ok, true);
    assert.equal((await remove(host, 'Newtown / Old Inn')).ok, true);
    assert.equal((await host.sdk.command('atlas.focus', { node: id })).ok, true);
    const gone = await remove(host, id);
    assert.equal(gone.ok, true, gone.message);
    const { atlas } = host.head().domains;
    assert.equal(JSON.stringify([atlas.places, atlas.keys, atlas.routes, atlas.placeRefs, atlas.focus]).includes(id), false);
    same('removed');
    await host.send('Wait.', said('Morning.'));
    assert.equal(on(host, 'Newton') ?? on(host, 'Newtown'), undefined, 'it does not come back by itself');
    await host.send('Back.', said('The town.', '~ place Newtown | kind: town | region: Lakeshire'));
    await host.send('Look.', said('Quiet.'));
    assert.ok(on(host, 'Newtown') && on(host, 'Newtown').id !== undefined, 'the story can go there again');
    same('back');
});

test('a swipe of the reply it was removed under keeps the rebuild the same as live', async t => {
    const { host, same } = await begin(t);
    await host.send('On.', said('A cave.', '~ place Limestone Hollow | kind: cave | region: Lakeshire'));
    await host.send('Off.', said('The village.', '~ place Bluewatch Village'));
    await host.send('Rest.', said('Night.'));
    assert.equal((await remove(host, 'Limestone Hollow')).ok, true);
    await host.swipe(said('A louder night.'));
    same('swiped');
});

// A trip on the real host (static rule mark `tripWith`; owner, 30 Dec; the Bluewatch test packs): the mounts that go along set its pace, a road called after its end does not
// refuse it, an older reply keeps both old readings, and replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const said = lines => `On.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const trip = host => host.sdk.query('atlas.trip', {});
const why = host => host.turn.problems().filter(row => row.index === host.store.headIndex()).map(row => row.message).join(' ');
async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    await host.send('Start.', said(['~ time June 3, 1200, 8:00 am', '~ place Wolfmere Outpost / Mews', '+ mount Asta | kind: horse | pace: 65', '+ mount Ash handcart | kind: cart | where: Wolfmere Outpost / Mews']));
    return host;
}
const same = async (host, label) => {
    const live = JSON.stringify(trip(host));
    host.store.rebuild();
    assert.equal(JSON.stringify(trip(host)), live, `${label}: rebuild`);
    assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(trip(host)), live, `${label}: Re-read`);
};
const outBy = road => ['! time +1h', `~ place ${road} | kind: road | with: Asta`, '~ trip Bluewatch Village | by: riding'];
const OUT = outBy('Frontier Road near Bluewatch Village');

test('a ride told on the road named after its end sets out from where the reply began, at the horse\'s pace and not the parked cart\'s', async t => {
    const host = await begin(t);
    await host.send('Ride.', said(OUT));
    assert.equal(why(host), '');
    assert.equal(trip(host).legs[0].from, 'Wolfmere Outpost');
    assert.match(trip(host).pace, /^riding, 65 km\/day/);
    await same(host, 'out');
});

test('so does one on a road the map does not know', async t => {
    const host = await begin(t);
    await host.send('Ride.', said(outBy('Old Drover Road')));
    assert.equal(why(host), '');
    assert.equal(trip(host).legs[0].from, 'Wolfmere Outpost');
    await same(host, 'unknown road');
});

test('home again from beside the town: a horse tied in it goes along, the cart in the other town does not; a street of the end is already there', async t => {
    const host = await begin(t);
    await host.send('There.', said(['! time +2d', '~ place Bluewatch Village', '~ mount Asta | where: Bluewatch Village / South Overlook']));
    await host.send('Home.', said(['~ trip Wolfmere Outpost | by: riding']));
    assert.equal(why(host), '');
    assert.match(trip(host).pace, /^riding, 65 km\/day/);
    await same(host, 'home');
    await host.send('Stop.', said(['~ trip stop', '~ place Bluewatch Village / Quay Road | kind: road', '~ trip Bluewatch Village | by: riding']));
    assert.match(why(host), /already there/);
});

test('"where: Rav" is the rider, by whatever name the reader goes; a place\'s name is not', async t => {
    const host = await begin(t);
    const pace = async where => { await host.send('On.', said([`~ mount Asta | where: ${where}`, '~ place Low Moor | kind: wild'])); return host.sdk.query('mounts.pace', {})?.slowest ?? null; };
    assert.equal(await pace('Rav'), 'Asta');
    assert.equal(await pace('Wolfmere Outpost'), null);
});

test('a cart that is with you sets the pace as before', async t => {
    const host = await begin(t);
    await host.send('Load.', said(['~ mount Ash handcart | where: with the party', '~ trip Bluewatch Village | by: riding']));
    assert.match(trip(host).pace, /^riding, 18 km\/day \(Ash handcart sets the pace\)/);
});

test('a reply from before the rule keeps the refusal and the slowest mount of all', async t => {
    const host = await begin(t);
    unmarked(host, 'tripWith');
    await host.send('Ride.', said(OUT));
    assert.match(why(host), /is not on the map/);
    await host.send('Back.', said(['~ place Bluewatch Village', '~ trip Wolfmere Outpost | by: riding']));
    assert.match(trip(host).pace, /18 km\/day \(Ash handcart/);
});

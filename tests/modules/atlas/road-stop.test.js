// A new stop the story gives no distance for while a trip is on lies on the trip's road (owner, 31 Dec): road-stop.js, on the real host with the Bluewatch test packs. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { roadStop } from '../../../modules/atlas/atlas/road-stop.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';

const said = lines => `On.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    await host.send('Start.', said(['~ time June 3, 1200, 8:00 am', '~ place Wolfmere Outpost']));
    return host;
}
const on = (host, name) => host.sdk.query('atlas.view', {}).places.find(place => place.name === name);
// The share of the way from Wolfmere Outpost to the end of the trip's leg, and how far off its line, in map units.
function lies(host, name) {
    const leg = host.sdk.query('atlas.trip', {}).legs[0];
    const a = on(host, leg.from), b = on(host, leg.to), p = on(host, name);
    const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy);
    return { at: ((p.x - a.x) * dx + (p.y - a.y) * dy) / long ** 2, off: Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / long };
}

test('two stops with no distance told lie on the road in order, at once and after the next message; a told one and a town keep their own place', async t => {
    const host = await begin(t);
    await host.send('Set out.', said(['~ trip Bluewatch Village | by: foot']));
    await host.send('Walk.', said(['! time +2h', '~ place Shale Dip | kind: wild']));
    assert.ok(host.sdk.query('atlas.trip', {}), host.turn.problems().map(row => row.message).join(' '));
    const shown = on(host, 'Shale Dip');
    const first = lies(host, 'Shale Dip');
    assert.ok(first.at > 0 && first.at < 1 && first.off < 0.01, JSON.stringify(first));
    await host.send('On.', said(['! time +10m', '~ place Long Cairn | kind: road']));
    assert.deepEqual([on(host, 'Shale Dip').x, on(host, 'Shale Dip').y, on(host, 'Shale Dip').guessed], [shown.x, shown.y, true]);
    const second = lies(host, 'Long Cairn');
    assert.ok(second.at > first.at && second.at < 1 && second.off < 0.01, JSON.stringify([first, second]));
    await host.send('Aside.', said(['~ place Heron Hut | kind: camp | at: 5 km north of Wolfmere Outpost']));
    await host.send('Wait.', 'Quiet.');
    assert.equal(on(host, 'Heron Hut').x, on(host, 'Wolfmere Outpost').x);
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live);
});

test('with no trip on, a new place goes beside the last one as before', async t => {
    const host = await begin(t);
    await host.send('Walk.', said(['~ place Shale Dip | kind: wild']));
    await host.send('Wait.', 'Quiet.');
    const a = on(host, 'Wolfmere Outpost'), p = on(host, 'Shale Dip');
    assert.ok(Math.hypot(p.x - a.x, p.y - a.y) <= 0.51);
});

test('the streets out of town take no time off the road, a stop off the line is no last stop, and a leg with no points gives nothing', () => {
    const places = [{ id: 'g', name: 'Gate', x: 0, y: 1 }, { id: 'a', name: 'A', x: 0, y: 0 }, { id: 'b', name: 'B', x: 0, y: -10 }, { id: 'far', name: 'Far', x: 6, y: -8 }, { id: 'cairn', name: 'Cairn', x: 0.2, y: -5 }, { id: 'c', name: 'C' }];
    const world = { places, find: ref => places.find(place => place.id === ref || place.name === ref) ?? null };
    const atlas = to => ({ trips: { 'sw_1.0': { kind: 'go', at: 0, rev: 1, to, by: 'foot', mode: 'foot', pace: 20, unit: 'day', mount: '', short: false, setOut: 0,
        legs: [{ from: 'Gate', to: 'A', km: 6, kind: 'street', days: 0.5, start: 0, arrive: 720 }, { from: 'A', to, km: 100, kind: 'road', days: 5, start: 720, arrive: 7920 }] } } });
    const y = (now, last) => roadStop(atlas('B'), world, { now, last })?.y;
    assert.deepEqual([y(720), y(0), y(720, 'far'), y(720, 'cairn'), y(7900)], [-1, -0.2, -1, -5.3, -9.8]);
    assert.equal(roadStop(atlas('C'), world, { now: 720 }), null);
    assert.equal(roadStop({ trips: {} }, world, { now: 720 }), null);
});

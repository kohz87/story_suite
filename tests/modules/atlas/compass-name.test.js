// A guessed spot lies on the side of its town its name tells, and a place said with or without "the" is one place (rule mark `theName`), on the real host with made-up places. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { turnedTo, wayInName } from '../../../modules/atlas/atlas/compass-name.js';
import { sameButThe } from '../../../modules/atlas/atlas/the-name.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const TOWN = 'Bluewatch Village';
const said = (...lines) => `On.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
async function begin(t, settings = {}) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false }, ...settings } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    await host.send('Morning.', said(`~ place ${TOWN}`));
    return host;
}
const view = host => host.sdk.query('atlas.view', {});
const named = (host, end) => view(host).places.filter(place => place.name.endsWith(end)).map(place => place.name);
const step = (host, name) => { const all = view(host).places, a = all.find(place => place.name === TOWN), b = all.find(place => place.name === name); return [b.x - a.x, b.y - a.y]; };
const go = async (host, ...lines) => { await host.send('We go.', said(...lines)); await host.send('Wait.', 'Quiet.'); };
const live = (host, label) => { const before = JSON.stringify(host.head()); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), before, label); };

test('the way a name tells: whole words and gates; not a longer word, the town\'s own name, or two ways', () => {
    assert.deepEqual(['Harrow / North Gate', 'Northgate', 'South-West Stair', 'the Eastern Quay', 'Shorn / South Bastion Road'].map(name => wayInName(name)), ['n', 'n', 'sw', 'e', 's']);
    assert.deepEqual(['Northman\'s Rest', 'Eastmere Yard', 'Mill', 'East Stair of the West Ward', 'North Road / Old Mill'].map(name => wayInName(name)), [null, null, null, null, null]);
    assert.deepEqual([wayInName('North Harrow / North Harrow Inn', 'North Harrow'), wayInName('North Harrow / South Quay', 'North Harrow')], [null, 's']);
});

test('a turned step is as long as it was and lies that way, by the reader\'s north', () => {
    for (const [dx, dy] of [[0.03, 0.04], [-0.05, 0], [0, -0.05], [0.04, -0.03]]) {
        const up = turnedTo({ dx, dy }, 'n', { north: 'up', east: 'right' });
        assert.ok(Math.abs(Math.hypot(up.dx, up.dy) - 0.05) < 1e-9 && up.dy > 0.045, JSON.stringify(up));
        assert.ok(turnedTo({ dx, dy }, 'n', { north: 'down', east: 'right' }).dy < -0.045);
    }
});

test('guessed gates lie on their sides, on every read; one told lies where the words say', async t => {
    const host = await begin(t);
    for (const name of ['North Gate', 'South Bastion Road', 'East Stair', 'Westgate']) await go(host, `~ place ${TOWN} / ${name} | kind: gate`);
    const [north, south, east, west] = ['North Gate', 'South Bastion Road', 'East Stair', 'Westgate'].map(name => step(host, `${TOWN} / ${name}`));
    assert.ok(north[1] > 2 * Math.abs(north[0]) && south[1] < -2 * Math.abs(south[0]), JSON.stringify([north, south]));
    assert.ok(east[0] > 2 * Math.abs(east[1]) && west[0] < -2 * Math.abs(west[1]), JSON.stringify([east, west]));
    live(host, 'sides');
    await go(host, `~ landmark ${TOWN} / North Gate | at: 300 m south of ${TOWN}`);
    assert.ok(step(host, `${TOWN} / North Gate`)[1] < 0);
    live(host, 'told');
});

test('"the" more or less: the one name that fits, never between two or over one written so', () => {
    const names = ['Shorn / The Wain & Trough', 'The Mill', 'Mill', 'Old Quay'];
    assert.deepEqual(['Shorn / Wain & Trough', 'the old quay', 'The Mill', 'Mill', 'Harrow / Wain & Trough'].map(name => sameButThe(names, name)),
        ['Shorn / The Wain & Trough', 'Old Quay', 'The Mill', 'Mill', 'Harrow / Wain & Trough']);
});

test('an inn said without its "the" is the inn the map or the scene has: place, landmark and route lines; an older reply\'s makes a second', async t => {
    const host = await begin(t);
    const inn = `${TOWN} / The Wain & Trough`;
    await host.send('In.', said(`~ place ${inn} | kind: inn`, `+ landmark ${TOWN} / Wain & Trough | kind: inn | at: 200 m north of ${TOWN}`));
    await host.send('Wait.', 'Quiet.');
    assert.deepEqual(named(host, 'Wain & Trough'), [inn], 'the scene\'s own, not on the map yet');
    await go(host, `~ place ${TOWN}`);
    await go(host, `~ place ${TOWN} / Wain & Trough | kind: inn`);
    assert.equal(host.sdk.query('scene.place', {}).name, inn);
    await go(host, `~ place ${TOWN}`);
    await go(host, '~ place Wain & Trough | kind: inn');
    assert.equal(host.sdk.query('scene.place', {}).name, inn);
    await go(host, `+ route ${TOWN} / Wain & Trough — Pine Camp | hours: 2`);
    assert.deepEqual(named(host, 'Wain & Trough'), [inn]);
    live(host, 'one inn');
    unmarked(host, 'theName');
    await go(host, `+ landmark ${TOWN} / Wain & Trough | kind: inn`);
    assert.equal(named(host, 'Wain & Trough').length, 2);
    live(host, 'older');
});

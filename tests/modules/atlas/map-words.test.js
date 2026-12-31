// Where the story's own places go since 30 Dec (static rule mark `mapWords`, a visit's `exact`), on the real host with made-up places: miles, km as travelled, names with a
// dash, a region that is no town, names the map knows by another, a guess inside its town, the question about it and the landmark line that answers. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { unmarked } from '../skills/skills-pass-helpers.js';
import { inMetric } from '../../../modules/atlas/atlas/capture-parts/told-distance.js';

const said = (...lines) => `On.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const TOWN = 'Bluewatch Village';
async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    await host.send('Morning.', said(`~ place ${TOWN}`));
    return host;
}
const view = host => host.sdk.query('atlas.view', {});
const on = (host, name) => view(host).places.find(place => place.name === name);
const scene = host => host.sdk.query('scene.place', {}).name;
const step = (host, from, to) => { const a = on(host, from), b = on(host, to), km = view(host).kmPerUnit; return [Math.round((b.x - a.x) * km * 10) / 10, Math.round((b.y - a.y) * km * 10) / 10]; };
const far = (host, from, to) => Math.hypot(...step(host, from, to));
const tail = host => host.st.promptLog.filter(entry => /_tail/.test(entry.key) && entry.value).map(entry => entry.value).at(-1) ?? '';
const go = async (host, ...lines) => { await host.send('We go.', said(...lines)); await host.send('Wait.', 'Quiet.'); };
const live = (host, label) => { const before = JSON.stringify(host.head()); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), before, label); };

test('miles, leagues, yards and feet are told in km and metres; anything else is as it was', () => {
    assert.deepEqual(['14 miles south of X', 'about 1 mile north of X', '2 leagues east of X', '300 yards west of X', '1,000 mi. east of X', '40 feet east of X'].map(inMetric),
        ['22.5 km south of X', 'about 1.6 km north of X', '9.7 km east of X', '274 m west of X', '1609.3 km east of X', '12 m east of X']);
    assert.deepEqual(['12 km north of X', 'a mile north of X', ''].map(inMetric), ['12 km north of X', 'a mile north of X', '']);
});

test('a camp told in miles lies that far, by road; an older reply\'s miles are not read', async t => {
    const host = await begin(t);
    await go(host, '~ place Willow-Copse | kind: wild | at: 10 miles north of Bluewatch Village');
    assert.deepEqual(step(host, TOWN, 'Willow-Copse'), [0, 12.9], '16.1 km of road');
    assert.equal(on(host, 'Willow-Copse').guessed, undefined);
    live(host, 'miles');
    unmarked(host, 'mapWords');
    await go(host, '~ place Heron Flats | kind: wild | at: 10 miles east of Bluewatch Village');
    assert.equal(on(host, 'Heron Flats').guessed, true);
});

test('a name after a dash is the place: a camp on a road, a room of a town; what only describes is left', async t => {
    const host = await begin(t);
    await go(host, '~ place Bluewatch Frontier Road — Shale Cleft Camp | kind: wild | at: 10 km north of Bluewatch Village');
    assert.equal(scene(host), 'Shale Cleft Camp');
    assert.deepEqual([step(host, TOWN, 'Shale Cleft Camp'), on(host, 'Bluewatch Frontier Road')], [[0, 8], undefined]);
    await go(host, `~ place ${TOWN} — Back Room | kind: room`);
    assert.equal(scene(host), `${TOWN} / Back Room`);
    await go(host, '~ place Farhaven — Guild Office | kind: building');
    assert.equal(scene(host), 'Farhaven / Guild Office', 'a town the map has not yet keeps its name');
    await go(host, `~ place ${TOWN} — a quiet place by the lake`);
    assert.equal(scene(host), TOWN);
    live(host, 'dash');
    unmarked(host, 'mapWords');
    await host.send('Old.', said('~ place Bluewatch Frontier Road — Pine Camp | kind: wild'));
    assert.equal(scene(host), 'Bluewatch Frontier Road');
});

test('a region\'s name makes no town, and the place a pack has under it is that place; a town\'s own spot is known by its name alone', async t => {
    const host = await begin(t);
    const region = 'Auvoth Compact';
    await go(host, `~ place ${region} / Split Gorge | kind: wild | region: ${region}`);
    assert.deepEqual([on(host, region), Boolean(on(host, `${region} / Split Gorge`))], [undefined, true]);
    await go(host, `~ place ${region} / Auvoth | region: ${region}`);
    assert.equal(scene(host), 'Auvoth');
    await go(host, `~ place ${TOWN} / Boom Spit | kind: wild`);
    await go(host, `~ place ${TOWN}`);
    await go(host, '~ place Boom Spit | kind: wild');
    assert.equal(scene(host), `${TOWN} / Boom Spit`);
    live(host, 'names');
});

test('a guessed spot is inside its town, is asked about, and is put where the landmark line says; words that tell where the town lies are no spot', async t => {
    const host = await begin(t);
    const gate = `${TOWN} / Lamps Gate`;
    await go(host, `~ place ${gate} | kind: gate | at: 70 km west of Auvoth`);
    assert.equal(on(host, gate).guessed, true);
    assert.ok(far(host, TOWN, gate) <= 0.5, String(far(host, TOWN, gate)));
    assert.match(tail(host), /The map only guesses where Bluewatch Village \/ Lamps Gate is\. [^\n]*The form: at: 300 m east of Bluewatch Village\./);
    live(host, 'guess');
    await host.send('There.', said(`+ landmark ${gate} | at: 800 m east of ${TOWN}`));
    assert.deepEqual([step(host, TOWN, gate), on(host, gate).guessed], [[0.8, 0], undefined]);
    await host.send('Wait.', 'Quiet.');
    assert.doesNotMatch(tail(host), /only guesses/);
    live(host, 'landmark');
});

test('a way between two of the eight is read, in words or letters; an older reply\'s is not', async t => {
    const host = await begin(t);
    await go(host, '~ place Willow-Copse | kind: wild | at: 10 km south-southwest of Bluewatch Village');
    assert.deepEqual(step(host, TOWN, 'Willow-Copse'), [-3.1, -7.6]);
    assert.equal(on(host, 'Willow-Copse').guessed, undefined);
    await go(host, '+ landmark Pine Cairn | at: 10 km ENE of Bluewatch Village');
    const [east, north] = step(host, TOWN, 'Pine Cairn');
    assert.ok(east > 2 * north && north > 0, `${east}, ${north}`);
    live(host, 'fine ways');
    unmarked(host, 'fineWays');
    await go(host, '+ landmark Heron Cairn | at: 10 miles south south west of Bluewatch Village');
    assert.equal(on(host, 'Heron Cairn')?.told, undefined);
    assert.notEqual(on(host, 'Heron Cairn')?.guessed, false);
    live(host, 'older');
});

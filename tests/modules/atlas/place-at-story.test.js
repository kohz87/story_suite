// `at:` on the place line and in the place's Edit, on the real host: live, shown before the next message, rebuild, swipe, Re-read, middle delete, reload, unmarked.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const said = (text, ...lines) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const COPSE = '~ place Willow-Copse | kind: wild | at: 12 km north of Bluewatch Village';
const FLATS = '~ place Heron Flats | kind: wild | at: 10 km east of Willow-Copse';

async function begin(t, map = {}) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false }, modules: { 'story-director': { 'atlas.map': map } } } });
    t.after(() => host.close());
    for (const pack of [BLUEWATCH_WORLD, BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live };
}
const view = host => host.sdk.query('atlas.view', {});
const on = (host, name) => view(host).places.find(place => place.name === name);
// From one place to another: units east and north, and the km the map's scale makes of them.
const step = (host, from, to) => { const a = on(host, from), b = on(host, to), km = view(host).kmPerUnit; return [Math.round((b.x - a.x) * km * 100) / 100, Math.round((b.y - a.y) * km * 100) / 100]; };
const point = place => [place.x, place.y, place.name, place.kind, place.here, place.outside, place.guessed, place.told, place.region];
const visits = host => host.store.receipts().filter(({ receipt }) => receipt.type === 'atlas.visit').length;
const start = async (t, map) => { const all = await begin(t, map); await all.host.send('Morning.', said('The village.', '~ place Bluewatch Village')); return all; };

// (the story's km are as travelled: 12 of them are 9.6 in a straight line by the map's road factor, 9.8 where a road of the pack leads that way)
for (const [label, map, way, far] of [['north up', {}, 1, 9.6], ['north down', { north: 'down' }, -1, 9.8]]) {
    test(`a camp told from the village, then one told from it, are shown at once where the next message saves them (${label})`, async t => {
        const { host, live } = await start(t, map);
        await host.send('We walk.', said('Willows.', '! time +3h', COPSE));
        assert.equal(host.sdk.query('scene.place', {}).name, 'Willow-Copse', 'told in km, it is not filed in the village');
        const first = on(host, 'Willow-Copse');
        assert.deepEqual([first.here, first.outside, first.told], [true, true, `${far} km north of Bluewatch Village`]);
        await host.send('We walk on.', said('Flats.', FLATS));
        assert.deepEqual(point({ ...on(host, 'Willow-Copse'), here: true }), point(first), 'saved where it was shown');
        const second = on(host, 'Heron Flats');
        await host.send('We rest.', said('Night.'));
        assert.deepEqual(point(on(host, 'Heron Flats')), point(second));
        assert.deepEqual(step(host, 'Bluewatch Village', 'Willow-Copse'), [0, far * way]);
        assert.deepEqual(step(host, 'Willow-Copse', 'Heron Flats'), [8, 0]);
        live('two camps');
        const sent = visits(host);
        await host.send('We rest more.', said('Dawn.'));
        await host.send('And more.', said('Noon.'));
        assert.equal(visits(host), sent, 'no visit again');
        assert.equal(host.sdk.query('scene.place', {}).at, '10 km east of Willow-Copse');
        await host.send('Home.', said('The village.', '~ place Bluewatch Village'));
        assert.equal(host.sdk.query('scene.place', {}).at, undefined, 'gone at the next move');
        live('home');
    });
}

test('"about 12 km" for a building is out of the village too, on the map where the words say', async t => {
    const { host, live } = await start(t);
    await host.send('We walk.', said('A mill.', '~ place Old Mill | kind: building | at: about 12 kilometres north of Bluewatch Village.'));
    assert.equal(host.sdk.query('scene.place', {}).name, 'Old Mill');
    await host.send('We rest.', said('Night.'));
    assert.deepEqual(step(host, 'Bluewatch Village', 'Old Mill'), [0, 9.6]);
    assert.equal(on(host, 'Old Mill').told, '9.6 kilometres north of Bluewatch Village');
    live('the mill');
});

test('spots in the village told in metres: filed in it, a chain, the narrator told the distances back; a middle delete keeps the point', async t => {
    const { host, live } = await start(t);
    await host.send('In.', said('A barge.', '~ place Rag Barge | kind: building | at: 300 m east of Bluewatch Village'));
    const name = 'Bluewatch Village / Rag Barge';
    assert.equal(host.sdk.query('scene.place', {}).name, name);
    const shown = point(on(host, name));
    await host.send('Up.', said('A loft.', '~ place Bluewatch Village / Net Loft | kind: room | at: 200 metres north of Rag Barge'));
    assert.deepEqual(point({ ...on(host, name), here: true }), shown);
    await host.send('Wait.', said('Quiet.'));
    assert.deepEqual(step(host, 'Bluewatch Village', name), [0.3, 0]);
    assert.deepEqual(step(host, name, 'Bluewatch Village / Net Loft'), [0, 0.2]);
    await host.send('Wait more.', said('Quiet still.'));
    const tail = host.st.promptLog.filter(entry => entry.value).map(entry => entry.value).at(-1);
    assert.match(host.st.promptLog.map(entry => entry.value).join('\n'), /Where places lie from Bluewatch Village \/ Net Loft[^\n]*Rag Barge 200 m south/, tail);
    live('spots');
    const loft = point(on(host, 'Bluewatch Village / Net Loft'));
    const at = host.ctx.chat.findIndex(message => message.mes.startsWith('A barge.'));
    await host.st.deleteMessage(at);
    assert.deepEqual(point(on(host, 'Bluewatch Village / Net Loft')), loft, 'told from a place whose reply is gone, it stays');
    live('middle delete');
});

test('a pack that moves the town moves its told spots with it, on the map and after a rebuild', async t => {
    const { host, live } = await start(t);
    await host.send('In.', said('A barge.', '~ place Bluewatch Village / Rag Barge | kind: building | at: 300 m east of the village'));
    await host.send('Wait.', said('Quiet.'));
    const name = 'Bluewatch Village / Rag Barge', was = on(host, name);
    const world = JSON.parse(BLUEWATCH_WORLD), town = world.content.places.find(place => place.name === 'Bluewatch Village');
    town.x += 7; town.y -= 3;
    const [major, minor, patch] = world.version.split('.').map(Number);
    world.version = `${major}.${minor}.${patch + 1}`;
    assert.equal((await host.packs.packs.install(JSON.stringify(world), { origin: 'pack.json' })).ok, true);
    const now = on(host, name);
    assert.ok(Math.abs(now.x - was.x - 7) < 1e-5 && Math.abs(now.y - was.y + 3) < 1e-5, `${was.x}, ${was.y} → ${now.x}, ${now.y}`);
    live('moved town');
});

test('a line that writes a wrong region for a spot in the village is put in the village\'s; an older reply keeps what it wrote; live, rebuild and Re-read agree', async t => {
    for (const marked of [true, false]) {
        const { host, live } = await start(t);
        const own = host.sdk.query('scene.place', {}).region;
        if (!marked) unmarked(host, 'townRegion');
        await host.send('In.', said('A lane.', '~ place Bluewatch Village / Eel Lane | kind: street | region: Saltmarsh | at: 200 m east of Bluewatch Village'));
        const place = () => host.sdk.query('scene.place', {}).region;
        assert.equal(place(), marked ? own : 'Saltmarsh');
        live('the lane');
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(place(), marked ? own : 'Saltmarsh', 'Re-read == live');
        await host.send('Wait.', said('Quiet.'));
        await host.send('Wait.', said('Quiet.'));
        assert.equal(on(host, 'Bluewatch Village / Eel Lane').region === 'Saltmarsh', false, 'the map has it right either way');
        live('mended');
    }
});

test('a wrong anchor gives the guess; a swipe takes the told place back; a Re-read reads an added `at:`', async t => {
    const { host, live } = await start(t);
    await host.send('We walk.', said('Willows.', '~ place Willow-Copse | kind: wild | at: 12 km north of Atlantis'));
    assert.deepEqual([on(host, 'Willow-Copse').guessed, on(host, 'Willow-Copse').told], [true, undefined]);
    await host.swipe(said('Willows.', '~ place Willow-Copse | kind: wild'));
    const at = host.ctx.chat.length - 1;
    await host.st.editMessage(at, said('Willows.', COPSE));
    assert.equal((await host.sdk.reread(at)).ok, true);
    await host.send('We rest.', said('Night.'));
    assert.deepEqual(step(host, 'Bluewatch Village', 'Willow-Copse'), [0, 9.6]);
    live('swiped and re-read');
});

test('without the mark the label is unused, as before', async t => {
    const { host, live } = await start(t);
    const restore = unmarked(host, 'placeAt');
    await host.send('We walk.', said('Willows.', COPSE));
    restore();
    assert.equal(host.sdk.query('scene.place', {}).at, undefined);
    await host.send('We rest.', said('Night.'));
    assert.deepEqual([on(host, 'Willow-Copse').guessed, on(host, 'Willow-Copse').told], [true, undefined]);
    live('unmarked');
});

test('the reader\'s "Where it lies" replays through a rebuild, a swipe, a Re-read, a middle delete of the anchor\'s reply, an export and a reload', async t => {
    const { host, live } = await start(t);
    await host.send('We walk.', said('Willows.', '~ place Willow-Copse | kind: wild'));
    await host.send('We walk on.', said('Flats.', '~ place Heron Flats | kind: wild'));
    await host.send('We rest.', said('Night.'));
    const edit = (place, at) => host.sdk.command('atlas.edit', { place, at }, { cause: 'ui' });
    assert.equal((await edit('Heron Flats', '5 km south of Willow-Copse')).ok, true);
    const flats = point(on(host, 'Heron Flats'));
    assert.deepEqual([on(host, 'Heron Flats').guessed, on(host, 'Heron Flats').told], [undefined, '5 km south of Willow-Copse']);
    live('edited');
    const refused = await edit('Willow-Copse', '1 km north of Heron Flats');
    assert.equal(refused.ok, false);
    assert.match(refused.message, /itself told from Willow-Copse/);
    const at = host.ctx.chat.length - 1;
    await host.sdk.reread(at);
    assert.deepEqual(point(on(host, 'Heron Flats')), flats, 'after a Re-read');
    live('re-read');
    await host.send('Dawn?', said('Dawn.'));
    await host.swipe(said('Noon.'));
    assert.deepEqual(point(on(host, 'Heron Flats')), flats, 'after a swipe');
    live('swiped');
    const kept = JSON.parse(JSON.stringify(host.ctx.chat)), head = JSON.stringify(host.head().domains.atlas);
    await host.st.loadChat([structuredClone(kept[0])], 'other');
    await host.st.loadChat(kept, 'copy');
    assert.equal(JSON.stringify(host.head().domains.atlas), head, 'exported and loaded again');
    const gone = host.ctx.chat.findIndex(message => message.mes.startsWith('Willows.'));
    await host.st.deleteMessage(gone);
    assert.deepEqual(point(on(host, 'Heron Flats')), flats, 'the anchor\'s reply deleted');
    live('middle delete');
    assert.equal((await edit('Heron Flats', '6 km south of Bluewatch Village')).ok, true, 'and it can be told anew');
});

test('a place shown before it is saved is refused as before', async t => {
    const { host } = await start(t);
    await host.send('We walk.', said('Willows.', COPSE));
    const out = await host.sdk.command('atlas.edit', { place: on(host, 'Willow-Copse').id, at: '1 km north of Bluewatch Village' }, { cause: 'ui' });
    assert.equal(out.ok, false);
    assert.match(out.message, /once your next message has put it on the map/);
});

test('a point saved as whole numbers can be told anew as a fraction', async t => {
    const { host } = await start(t);
    await host.send('We walk.', said('Willows.', COPSE));
    await host.send('On.', said('We walk on.'));
    const edit = async patch => host.sdk.command('atlas.edit', { place: on(host, 'Willow-Copse').id, ...patch }, { cause: 'ui' });
    assert.equal((await edit({ x: 40, y: 40 })).ok, true);
    const out = await edit({ at: '700 m south-west of Bluewatch Village' });
    assert.equal(out.ok, true, out.message);
    const { x, y } = on(host, 'Willow-Copse');
    assert.ok(!Number.isInteger(x) && !Number.isInteger(y));
});

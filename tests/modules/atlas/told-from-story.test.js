// A spot told from a ward follows it on the real host: live, rebuild, swipe, Re-read, middle delete, the ward moved by Edit and by a pack.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';

const said = (text, ...lines) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const TOWN = 'Bluewatch Village', HULK = `${TOWN} / Hulkrow`, HOUSE = `${TOWN} / House`, LOFT = `${TOWN} / Loft`;
const packWith = (version, x) => { const pack = JSON.parse(BLUEWATCH_WORLD); pack.version = version; pack.content.places.push({ ...pack.content.places.find(place => place.name === TOWN), id: 'hulkrow', name: HULK, aliases: ['Hulkrow'], kind: 'district', x }); return JSON.stringify(pack); };

async function begin(t, map = {}) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false }, modules: { 'story-director': { 'atlas.map': map } } } });
    t.after(() => host.close());
    for (const pack of [packWith('4.0.1', 64), BLUEWATCH_GAME]) { const out = await host.packs.packs.install(pack, { origin: 'pack.json' }); assert.equal(out.ok, true, JSON.stringify(out)); }
    await host.send('Morning.', said('The village.', `~ place ${TOWN}`));
    await host.send('In.', said('A house.', `~ place ${HOUSE} | kind: building | at: 150 m east of Hulkrow`));
    await host.send('Up.', said('A loft.', `~ place ${LOFT} | kind: room | at: 100 m north of House`));
    await host.send('Wait.', said('Quiet.'));
    return host;
}
const live = (host, label) => { const before = JSON.stringify(host.head()), drawn = JSON.stringify(points(host)); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`); assert.equal(JSON.stringify(points(host)), drawn, label); };
const points = host => { const { places } = host.sdk.query('atlas.view', {}); return Object.fromEntries([TOWN, HULK, HOUSE, LOFT].map(name => { const place = places.find(each => each.name === name); return [name, place && [place.x, place.y, places.find(each => each.id === place.from)?.name]]; })); };
// Metres east and north from one place to another.
const metres = (host, from, to) => { const all = points(host), km = host.sdk.query('atlas.view', {}).kmPerUnit; return [0, 1].map(i => Math.round((all[to][i] - all[from][i]) * km * 1000)); };
const hangs = (host, label, up = 1) => { assert.deepEqual([metres(host, HULK, HOUSE), metres(host, HOUSE, LOFT)], [[150, 0], [0, 100 * up]], label); assert.deepEqual([points(host)[HOUSE][2], points(host)[LOFT][2]], [HULK, HOUSE], label); live(host, label); };
const move = (host, at) => host.sdk.command('atlas.edit', { place: host.sdk.query('atlas.view', {}).places.find(place => place.name === HULK).id, at }, { cause: 'ui' });

test('the ward moved by Edit takes its spots along, through a rebuild, a swipe, a Re-read, a reload and a middle delete', async t => {
    const host = await begin(t);
    hangs(host, 'told');
    const moved = await move(host, `500 m south of ${TOWN}`);
    assert.equal(moved.ok, true, moved.message);
    assert.deepEqual(metres(host, TOWN, HOUSE), [150, -500]);
    hangs(host, 'moved');
    await host.swipe(said('Still quiet.'));
    assert.deepEqual(metres(host, TOWN, HOUSE), [150, 0], 'the Edit was on the swiped reply, so the ward is back, and its spots with it');
    hangs(host, 'swiped');
    assert.equal((await move(host, `700 m south of ${TOWN}`)).ok, true);
    assert.deepEqual(metres(host, TOWN, HOUSE), [150, -700]);
    await host.send('Wait more.', said('Dusk.'));
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(metres(host, TOWN, HOUSE), [150, -700]);
    hangs(host, 're-read');
    const kept = JSON.parse(JSON.stringify(host.ctx.chat)), was = points(host);
    await host.st.loadChat([structuredClone(kept[0])], 'other');
    await host.st.loadChat(kept, 'copy');
    assert.deepEqual(points(host), was, 'loaded again');
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => message.mes.startsWith('The village.')));
    hangs(host, 'middle delete');
});

test('a pack that moves the ward takes its spots along; the ward gone, they stay where they were told', async t => {
    const host = await begin(t);
    const was = points(host);
    assert.equal((await host.packs.packs.install(packWith('4.0.2', 64.05), { origin: 'pack.json' })).ok, true);
    assert.ok(Math.abs(points(host)[HOUSE][0] - was[HOUSE][0] - 0.05) < 1e-5);
    hangs(host, 'pack moved it');
    const without = JSON.parse(BLUEWATCH_WORLD);
    without.version = '4.0.3';
    assert.equal((await host.packs.packs.install(JSON.stringify(without), { origin: 'pack.json' })).ok, true);
    assert.deepEqual(points(host)[HOUSE], [was[HOUSE][0], was[HOUSE][1], undefined]);
    assert.deepEqual(points(host)[LOFT], [was[LOFT][0], was[LOFT][1], HOUSE]);
    live(host, 'ward gone');
});

test('with north down the told way is down the map, before and after the ward moves', async t => {
    const host = await begin(t, { north: 'down' });
    hangs(host, 'told', -1);
    assert.equal((await move(host, `500 m south of ${TOWN}`)).ok, true);
    assert.deepEqual(metres(host, TOWN, HOUSE), [150, 500]);
    hangs(host, 'moved', -1);
});

test('the reply that saved the middle spot of a chain is deleted while the ward is moved: the last one goes to the point it was told at', async t => {
    const host = await begin(t);
    const told = points(host)[LOFT];
    assert.equal((await move(host, `500 m south of ${TOWN}`)).ok, true);
    assert.notDeepEqual(points(host)[LOFT], told);
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => message.mes.startsWith('A house.')));
    const now = points(host);
    assert.equal(now[HOUSE], undefined, 'the house is gone');
    assert.deepEqual(now[LOFT], [told[0], told[1], undefined]);
    live(host, 'middle delete');
});

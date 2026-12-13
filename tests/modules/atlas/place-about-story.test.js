// What a place the story makes up is (owner, 13 Dec: the map says nothing of a generated place): the narrator's `about:` on a new place's line is saved at
// its visit and shown on the map; the reader can write or change it; live, on replay, after a swipe and a Re-read, and never without the mark placeAbout.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { cleanAbout } from '../../../modules/atlas/atlas/domain.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const said = (text, ...lines) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const POST = 'A palisade on the frontier road; horses and a smith.';
// The Bluewatch world, whose Wolfmere Outpost says what it is.
const WORLD = JSON.parse(BLUEWATCH_WORLD);
WORLD.content.places.find(place => place.name === 'Wolfmere Outpost').note = POST;
const CAVE = 'A dry cave above a spring; shelter, water and bats.';
const HOLLOW = `~ place Limestone Hollow | kind: cave | region: Lakeshire | about: ${CAVE}`;

async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    for (const pack of [JSON.stringify(WORLD), BLUEWATCH_GAME]) assert.equal((await host.packs.packs.install(pack, { origin: 'pack.json' })).ok, true);
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live };
}
const on = (host, name) => host.sdk.query('atlas.view', {}).places.find(place => place.name === name);
const tail = host => host.st.promptLog.filter(entry => entry.value).map(entry => entry.value).join('\n');

test('a new place\'s line is on the map once the next reply starts, stays when the party leaves, and is told to the narrator while they are there', async t => {
    const { host, live } = await begin(t);
    await host.send('We climb.', said('A cave.', HOLLOW));
    assert.equal(host.sdk.query('scene.place', {}).about, CAVE);
    await host.send('We rest.', said('Night.'));
    assert.equal(on(host, 'Limestone Hollow').note, CAVE);
    live('visited');
    await host.send('On.', said('The village.', '~ place Bluewatch Village'));
    assert.equal(host.sdk.query('scene.place', {}).about, undefined, 'the next place does not take it');
    await host.send('Back.', said('The cave again.', '~ place Limestone Hollow | about: Something else entirely.'));
    await host.send('Sleep.', said('Morning.'));
    assert.equal(on(host, 'Limestone Hollow').note, CAVE, 'the first line stays');
    assert.ok(tail(host).includes(`Here: Limestone Hollow — ${CAVE}`));
    live('back');
});

test('a swipe takes the line back with its reply, and a Re-read of the newest reply takes an added line', async t => {
    const { host, live } = await begin(t);
    await host.send('We climb.', said('A cave.', HOLLOW));
    await host.swipe(said('A barn.', '~ place Old Barn | kind: ruin | region: Lakeshire'));
    const at = host.ctx.chat.length - 1;
    await host.st.editMessage(at, said('A barn.', '~ place Old Barn | kind: ruin | region: Lakeshire | about: A roofless barn; hay and a dry corner.'));
    assert.equal((await host.sdk.reread(at)).ok, true);
    await host.send('In.', said('Dust.'));
    assert.equal(on(host, 'Limestone Hollow'), undefined);
    assert.equal(on(host, 'Old Barn').note, 'A roofless barn; hay and a dry corner.');
    live('swiped and re-read');
});

test('without the mark the label is unused, as before', async t => {
    const { host, live } = await begin(t);
    const restore = unmarked(host, 'placeAbout');
    await host.send('We climb.', said('A cave.', HOLLOW));
    restore();
    await host.send('We rest.', said('Night.'));
    assert.equal(on(host, 'Limestone Hollow').note, '');
    live('unmarked');
});

test('the reader writes or changes it, also for a pack\'s place; an empty one goes back to the pack; too long is refused', async t => {
    const { host, live } = await begin(t);
    await host.send('We climb.', said('A cave.', '~ place Limestone Hollow | kind: cave | region: Lakeshire'));
    await host.send('We rest.', said('Night.'));
    const edit = (place, about) => host.sdk.command('atlas.edit', { place, about }, { cause: 'ui' });
    assert.equal((await edit('Limestone Hollow', 'Our hiding place.')).ok, true);
    assert.equal(on(host, 'Limestone Hollow').note, 'Our hiding place.');
    assert.equal(on(host, 'Wolfmere Outpost').note, POST);
    assert.equal((await edit('Wolfmere Outpost', 'Horses here are good.')).ok, true);
    assert.equal(on(host, 'Wolfmere Outpost').note, 'Horses here are good.');
    assert.equal((await edit('Wolfmere Outpost', '')).ok, true);
    assert.equal(on(host, 'Wolfmere Outpost').note, POST);
    assert.equal((await edit('Limestone Hollow', 'x'.repeat(501))).ok, false);
    assert.equal(on(host, 'Limestone Hollow').note, 'Our hiding place.');
    live('edited');
});

test('a spot\'s line is not its town\'s; a line the reader cleared stays cleared; a renamed pack place keeps its pack note', async t => {
    const { host, live } = await begin(t);
    for (const name of ['Auvoth · Guild Hall', 'Oakham — Back Room']) {
        await host.send('In.', said('A room.', `~ place ${name} | kind: hall | about: A hall with a job board.`));
        await host.send('Wait.', said('Quiet.'));
        assert.equal(on(host, name.split(/ [·—] /)[0]).note, '', name);
    }
    await host.send('We climb.', said('A cave.', HOLLOW));
    await host.send('We rest.', said('Night.'));
    const edit = fields => host.sdk.command('atlas.edit', fields, { cause: 'ui' });
    assert.equal((await edit({ place: 'Limestone Hollow', about: '' })).ok, true);
    await host.send('Still here.', said('Dawn.'));
    assert.equal(on(host, 'Limestone Hollow').note, '');
    assert.equal((await edit({ place: 'Wolfmere Outpost', name: 'Wolf Post' })).ok, true);
    await host.send('North.', said('The post.', '~ place Wolf Post | about: A line of the narrator.'));
    await host.send('Wait.', said('Snow.'));
    assert.equal(on(host, 'Wolf Post').note, POST);
    live('spots, cleared, renamed');
});

test('a line that comes to nothing sends no visit, again and again', async t => {
    const { host } = await begin(t);
    await host.send('We climb.', said('A cave.', `~ place Limestone Hollow | kind: cave | region: Lakeshire | about: none ${'x'.repeat(250)}`));
    await host.send('One.', said('Night.'));
    const visits = () => host.sdk.query('atlas.view', {}).places.find(place => place.name === 'Limestone Hollow').visits;
    const seen = visits();
    await host.send('Two.', said('Night.'));
    await host.send('Three.', said('Night.'));
    assert.equal(visits(), seen);
});

test('a line is cut at a whole word, loses its markup, and one that says nothing is none', () => {
    assert.equal(cleanAbout('  **A**   dry\ncave '), 'A dry cave');
    for (const empty of ['', ' ', 'none', 'None.', 'Same as before.', 'N/A.', 'Unknown', 'N/A', '…', '-', null, undefined]) assert.equal(cleanAbout(empty), '');
    assert.equal(cleanAbout(`洞窟 ${'水'.repeat(300)}`, 200).length, 200, 'text without spaces is cut at the limit');
    assert.equal(cleanAbout(`${'x'.repeat(199)}🦇🦇`, 200), 'x'.repeat(199), 'an emoji is never cut in half');
    const long = cleanAbout('salt, fish and rope '.repeat(40), 200);
    assert.ok(long.length <= 200 && /(?:salt|fish|and|rope)$/.test(long), long);
    assert.equal(cleanAbout(long, 200), long);
});

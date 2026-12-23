// A place edited out of a reply leaves the map on the Re-read, unless something else names or uses it (atlas/stale-visit.js), on the real host.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openWorld } from '../../suite/qa/helpers/random/world.js';

const said = (text, ...lines) => `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const RING = '~ place Stone Ring | kind: ruin';
const names = host => Object.values(host.head().domains.atlas.places).map(place => place.name).sort();
const has = (host, name = 'Stone Ring') => names(host).includes(name) || host.sdk.query('atlas.view', {}).places.some(place => place.name === name);
const plain = value => JSON.parse(JSON.stringify(value));
const unnumbered = value => JSON.parse(JSON.stringify(value, (key, each) => (['rev', 'revs', 'pulse', 'pulseQuiet'].includes(key) ? undefined : each)));

// A chat of these replies' lines after a first plain one; `index(n)`: the message of the nth of them (from 1).
async function chat(t, ...replies) {
    t.mock.method(console, 'warn', () => {});
    let host = await openWorld();
    t.after(() => host.close());
    const send = async (...lines) => { await host.send('Go on.', said(`Reply ${host.ctx.chat.length}.`, ...lines)); await host.settled(); };
    await send('~ time 9:00 am');
    for (const lines of replies) await send(...lines);
    const index = n => 2 + 2 * n;
    // The reply's block becomes `lines`, read as the edit reads it, then Re-read again: twice equals once, and a rebuild and a reload equal live.
    const edit = async (n, ...lines) => {
        await host.st.editMessage(index(n), said(`Reply ${index(n)}.`, ...lines));
        for (const again of [false, true]) {
            const before = unnumbered(host.head());
            const out = await host.sdk.reread(index(n));
            assert.equal(out.ok, true, out.message);
            await host.settled();
            if (again) assert.deepEqual(unnumbered(host.head()), before, 'Re-read twice equals once');
        }
        const live = plain(host.head());
        host.store.rebuild();
        assert.deepEqual(plain(host.head()), live, 'rebuild == live');
        const cold = await openWorld(host);
        try { assert.deepEqual(plain(cold.head()), live, 'reload == live'); } finally { cold.close(); }
        assert.deepEqual(host.store.problems(), []);
    };
    return { host, send, edit, index };
}

test('a place only the edited line named leaves the map, with the road and the time going on after it', async t => {
    const { host, send, edit } = await chat(t, [RING], ['~ place Weir', '! time +1d'], ['+ item Rope', '! time +1d'], []);
    assert.ok(has(host));
    await edit(1, '+ coin 2');
    assert.deepEqual([has(host), has(host, 'Weir')], [false, true]);
    assert.ok(!Object.keys(host.head().domains.atlas.keys).includes('stone ring'));
    await send(RING);
    await send();
    assert.ok(has(host), 'told again later, it is a new place');
});

test('the last reply too: its line edited to another name, the map has the new one alone', async t => {
    const { host, send, edit } = await chat(t, [RING], []);
    await edit(1, '~ place Stone Rings');
    await send();
    await send();
    assert.deepEqual(names(host).filter(name => /stone/i.test(name)), ['Stone Rings']);
});

test('a Re-read of an unchanged reply keeps its place, also when the story has moved on', async t => {
    const { host, edit } = await chat(t, [RING], ['~ place Weir'], []);
    await edit(1, RING);
    assert.ok(has(host));
});

const KEPT = {
    'a later line that moves there again': [['~ place Weir'], [RING]],
    'a landmark line': [['+ landmark Stone Ring — a ring of old stones | region: Vale'], ['~ place Weir']],
    'a road to it': [['~ place Weir'], ['+ route Weir to Stone Ring — a cart track | days: 1']],
    'a thing left there, taken up again later': [['+ item Rope'], ['- item Rope | left at: Stone Ring'], ['+ item Rope | from: Stone Ring'], ['~ place Weir']],
    'where a person is': [['~ place Weir'], ['~ npc Joost | where: Stone Ring']],
    'a mount stabled there': [['+ mount Brown mare | kind: horse'], ['~ mount Brown mare | where: Stone Ring'], ['~ place Weir']],
    'a place told from it': [['~ place Heron Flats | kind: wild | at: 3 km north of Stone Ring'], ['~ place Weir']],
    'a spot in it': [['~ place Stone Ring / Cellar'], ['~ place Weir']],
    'only its possessive': [['~ place Weir'], ['+ quest Old stones — learn the Stone Ring\'s secret']],
    'a quest that names it': [['~ place Weir'], ['+ quest Old stones — find what lies under Stone Ring']],
};
for (const [what, later] of Object.entries(KEPT)) {
    test(`it stays while something else names it: ${what}`, async t => {
        const { host, edit } = await chat(t, [RING], ...later, []);
        const before = names(host);
        assert.ok(has(host));
        await edit(1, '+ coin 2');
        assert.ok(has(host));
        assert.deepEqual(names(host), before);
    });
}

test('a spot stays while its own name alone is used, and leaves when nothing names it', async t => {
    const CAVE = '~ place Deep Cave | kind: building';
    for (const later of [['+ quest Old stones — find the way down in Deep Cave'], ['~ npc Joost | where: Deep Cave'], []]) {
        const { host, edit } = await chat(t, ['~ place Sails | kind: city'], [CAVE], ['~ place Weir'], later, []);
        assert.ok(has(host, 'Sails / Deep Cave'), names(host).join());
        await edit(2, '+ coin 2');
        assert.equal(has(host, 'Sails / Deep Cave'), later.length > 0, later[0] ?? 'nothing');
    }
});

test('it stays when an earlier reply left a thing there, or the edited reply still names it', async t => {
    const first = await chat(t, ['+ item Rope'], ['- item Rope | left at: Stone Ring'], [RING], ['~ place Weir'], []);
    await first.edit(3, '+ coin 2');
    assert.ok(has(first.host));
    const own = await chat(t, ['+ item Rope'], [RING], ['~ place Weir'], []);
    await own.edit(2, '- item Rope | left at: Stone Ring');
    assert.ok(has(own.host));
});

test('a place the reader changed by hand stays, and so does one of the pack', async t => {
    for (const fields of [{ kind: 'hall' }, { x: 42, y: 44 }, { about: 'Where we met.' }, { name: 'Ring of Stones' }]) {
        const { host, edit } = await chat(t, [RING], ['~ place Weir'], []);
        const id = Object.values(host.head().domains.atlas.places).find(place => place.name === 'Stone Ring').id;
        assert.equal((await host.sdk.command('atlas.edit', { place: id, ...fields }, { cause: 'ui' })).ok, true);
        await edit(1, '+ coin 2');
        assert.ok(host.head().domains.atlas.places[id], JSON.stringify(fields));
    }
    const pack = await chat(t, ['~ place Ford'], ['~ place Weir'], []);
    await pack.edit(1, '+ coin 2');
    assert.ok(names(pack.host).includes('Ford'));
});

test('a delete and a swipe do what they did: the reply goes, and its place with it; a later reply keeps its own', async t => {
    const { host, index } = await chat(t, ['~ place Weir'], [RING], ['~ place Weir'], []);
    await host.st.deleteMessage(index(2));
    await host.st.deleteMessage(index(2) - 1);
    assert.ok(!has(host));
    assert.ok(has(host, 'Weir'));
});

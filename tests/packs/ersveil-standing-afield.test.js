// Frontier rules 1.4.0 adds a second Standing list (`standing-afield`, twelve more powers) beside the first. The first is untouched, so a chat that
// uses it keeps its definition and its scores: nothing to migrate, and the new list is turned on by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, success } from '../modules/data-modules/helpers.js';

const NOW = JSON.parse(readFileSync(new URL('../../examples/packs/ersveil-game/pack.json', import.meta.url), 'utf8'));
const FIRST = 'pack.ersveil-game/standing', SECOND = 'pack.ersveil-game/standing-afield';
const before = () => { const pack = structuredClone(NOW); pack.version = '1.3.0'; pack.content.dataModules = pack.content.dataModules.filter(module => module.slug !== 'standing-afield'); return pack; };
const block = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const row = (host, module) => host.sdk.query('dataModules.setup').find(item => item.module === module);
const pinOf = async (host, module) => { const { hash, packHash } = row(host, module); success(await host.sdk.command('dm.pin', { module, hash, packHash })); };
const scores = (host, module) => host.head().domains.dataModules.instances[module].chat.fields.standing;

test('the two lists share no power, and the second works exactly as the first', () => {
    const [first, second] = ['standing', 'standing-afield'].map(slug => NOW.content.dataModules.find(module => module.slug === slug));
    const keys = module => module.state.standing.keys;
    assert.equal(keys(first).length, 10);
    assert.equal(keys(second).length, 12);
    assert.deepEqual(keys(second).filter(key => keys(first).includes(key)), []);
    for (const module of [first, second]) assert.deepEqual(Object.keys(module.screens[0].layout.root.props.names), keys(module), 'every power has its name');
    const bare = module => JSON.stringify([module.state, module.rewards, module.kinds, module.exports]).replaceAll(JSON.stringify(keys(module)), '[]');
    assert.equal(bare(second), bare(first));
});

test('a chat on 1.3.0 keeps its scores over the update, has nothing to migrate, and can turn the new list on', async t => {
    const host = await world(t, before());
    await pinOf(host, FIRST);
    await host.send('On.', block(['+ dm standing | kind: gain | faction: auvoth | size: great']));
    const had = structuredClone(scores(host, FIRST)), hash = row(host, FIRST).hash;
    assert.ok(had.auvoth > 0);
    const done = await host.packs.packs.install(JSON.stringify(NOW), { origin: 'pack.json' });
    assert.equal(done.ok, true, JSON.stringify(done.errors));
    assert.equal(row(host, FIRST).hash, hash, 'the first list is the same definition');
    assert.deepEqual(scores(host, FIRST), had);
    await pinOf(host, SECOND);
    await host.send('On.', block(['+ dm standing-afield | kind: gain | faction: deepwalkers | size: great', '- dm standing | kind: loss | faction: auvoth | size: small']));
    assert.ok(scores(host, SECOND).deepwalkers > 0);
    assert.ok(scores(host, FIRST).auvoth < had.auvoth && scores(host, FIRST).auvoth > 0);
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'replay equals live');
});

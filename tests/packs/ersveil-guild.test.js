// The shipped Ersveil Guild rank (game pack 1.3.0): the module keeps only whether you registered and your letter (register, promote F to S).
// Dues, contracts, the year end and the examination are gone (a contract is an ordinary quest; the exam is a quest the Director may raise).
// Its one screen is a card chip under your name, "E-rank adventurer", and nothing before you register. A chat on the 1.2.1 module migrates
// and keeps its registration and letter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, success, reply, rebuilt, reload } from '../modules/data-modules/helpers.js';
import { grammarFor } from '../../modules/data-modules/part.js';

const ID = 'pack.ersveil-game/guild-membership';
const ersveil = () => JSON.parse(readFileSync(new URL('../../examples/packs/ersveil-game/pack.json', import.meta.url), 'utf8'));
const oldGuild = () => JSON.parse(readFileSync(new URL('fixtures/ersveil-guild-1.2.1.json', import.meta.url), 'utf8'));
const guildOnly = (definition, version) => ({ ...ersveil(), version, content: { ...ersveil().content, dataModules: [definition] } });

async function pinGuild(host) {
    const offer = host.sdk.query('dataModules.offers').find(row => row.module === ID);
    success(await host.sdk.command('dm.pin', { module: ID, hash: offer.hash, packHash: offer.packHash }));
}
const guild = host => host.sdk.query('dataModules.view', { module: ID }).chat;
const chips = host => host.sdk.query('dataModules.chips', {});

test('the module keeps registered and letter only, with the kinds register and promote and no rules', () => {
    const definition = ersveil().content.dataModules.find(module => module.slug === 'guild-membership');
    assert.deepEqual(Object.keys(definition.state), ['registered', 'letter']);
    assert.deepEqual(Object.keys(definition.kinds), ['register', 'promote']);
    assert.equal(definition.rules, undefined);
    assert.equal(definition.stateVersion, 3);
    assert.deepEqual(definition.screens.map(screen => [screen.id, screen.mounts]), [['ersveil-guild-membership', ['card']]]);
});

test('register starts at F, a promotion names a new letter; the card chip follows and is absent before registering', async t => {
    const host = await world(t, ersveil());
    await pinGuild(host);
    await host.send('Begin.', 'The guild hall.');
    assert.deepEqual(guild(host), { registered: false, letter: 'F' });
    assert.deepEqual(chips(host), [], 'no chip before you register');
    await host.send('I sign.', reply('+ dm guild-membership — signs the ledger | kind: register'));
    assert.deepEqual(chips(host), [{ module: ID, text: 'F-rank adventurer' }]);
    await host.send('The panel meets.', reply('~ dm guild-membership — the examiners pass them | kind: promote | letter: E'));
    assert.deepEqual(guild(host), { registered: true, letter: 'E' });
    assert.deepEqual(chips(host), [{ module: ID, text: 'E-rank adventurer' }]);
    assert.deepEqual(host.turn.problems().filter(problem => problem.code !== 'NO_CHANGES'), []);
    rebuilt(host);
});

test('a second registration and a promotion to the same letter are refused; the old kinds are lines the story no longer has', async t => {
    const host = await world(t, ersveil());
    await pinGuild(host);
    await host.send('Begin.', 'The guild hall.');
    await host.send('I sign.', reply('+ dm guild-membership — signs the ledger | kind: register'));
    await host.send('Again.', reply('+ dm guild-membership — signs again | kind: register'));
    await host.send('Same.', reply('~ dm guild-membership — no change | kind: promote | letter: F'));
    await host.send('Work.', reply('+ dm guild-membership — brush-hogs | kind: contract'));
    assert.deepEqual(guild(host), { registered: true, letter: 'F' });
    assert.ok(host.turn.problems().length > 0, 'the contract line is refused with a Problem');
    assert.doesNotMatch(grammarFor(host.head()), /dues|contract|yearend/u, 'the narrator is taught register and promote only');
});

test('a chat on the 1.2.1 module migrates to 1.3.0 and keeps its registration and letter; the old fields are gone, replay agrees', async t => {
    const host = await world(t, guildOnly(oldGuild(), '1.2.1'));
    await pinGuild(host);
    await host.send('Begin.', 'The guild hall.');
    await host.send('I sign.', reply('+ dm guild-membership — signs the ledger | kind: register'));
    await host.send('Work.', reply('+ dm guild-membership — brush-hogs | kind: contract'));
    await host.send('The panel meets.', reply('~ dm guild-membership — the examiners pass them | kind: promote | letter: D'));
    assert.equal(guild(host).contracts, 1);
    success(await host.packs.packs.install(ersveil()));
    const row = host.sdk.query('dataModules.setup').find(entry => entry.module === ID);
    assert.equal(row.status, 'Migration available', row.reason);
    await host.send('Migrate here.', 'A reply.');
    success(await host.sdk.command('dm.migrate', { module: ID, hash: row.hash, packHash: row.packHash }));
    assert.deepEqual(guild(host), { registered: true, letter: 'D' });
    assert.deepEqual(chips(host), [{ module: ID, text: 'D-rank adventurer' }]);
    await host.send('Later.', reply('~ dm guild-membership — a hard exam | kind: promote | letter: C'));
    assert.equal(guild(host).letter, 'C');
    await reload(host);
});

test('a migration that drops fields must name them; one that drops a field still in the state is refused by the checker', async t => {
    const broken = ersveil();
    const definition = broken.content.dataModules.find(module => module.slug === 'guild-membership');
    definition.migrations[1].drop.push('letter');
    const host = await world(t);
    const result = await host.packs.packs.install(broken);
    assert.equal(result.ok, false);
    assert.match(JSON.stringify(result), /drops a list of old field names/u);
});

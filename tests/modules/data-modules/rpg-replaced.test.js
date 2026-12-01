// While Text RPG (a feature that replaces the RPG) is on and the RPG is off, the RPG's role blocks (character, skills, foes, rules) teach nothing and their lines are refused quietly;
// their stored values stay, and with the RPG on, or with neither on, nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { textRpgModule } from '../../../examples/text-rpg/src/module.js';
import { COMBAT_V1_TEMPLATES } from '../../../modules/rpg/templates-combat.js';
import { definition as filler, pack, reply } from './helpers.js';

// Text RPG teaches skill lines of its own, so it loads without the built-in Skills (which takes its place).
const BESIDE_TEXT_RPG = BUILTIN_MODULES.filter(mod => mod.id !== 'skills');

async function world(t, withFiller = true) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    host = await createHost({ core: true, modules: [...BESIDE_TEXT_RPG, textRpgModule({ feature: id => host.sdk.feature(id) })] });
    t.after(() => host.close());
    const defs = COMBAT_V1_TEMPLATES.map(({ name, definition }, n) => { const copy = structuredClone(definition); delete copy.id; delete copy.pack; return Object.assign(copy, { slug: `t${n}-${definition.role}`, name }); });
    assert.equal((await host.packs.packs.install(pack(withFiller ? [...defs, filler()] : defs))).ok, true);
    for (const offer of host.sdk.query('dataModules.offers')) { const pinned = await host.sdk.command('dm.pin', { module: offer.module, hash: offer.hash, packHash: offer.packHash, subjects: [] }); assert.equal(pinned.ok, true, pinned.message); }
    return host;
}
const sentOf = (host, key) => host.st.promptLog.filter(entry => entry.key === key && entry.value).at(-1)?.value ?? '';
const health = host => JSON.stringify(host.head().domains.dataModules.instances['pack.dm-test/t0-character']);

test('Text RPG on, RPG off: no role block teaches a line or sits in the tail; a block with no role still does', async t => {
    const host = await world(t);
    host.features.set('text-rpg.on', true);
    await host.send('Hello.', 'Quiet.');
    const taught = sentOf(host, 'story_suite_static'), tail = sentOf(host, 'story_suite_tail_1');
    assert.doesNotMatch(taught, /dm t[0-3]-|COMBAT SYSTEM|set-slot-N|One character: seven stats/);
    assert.match(taught, /dm counter /, 'the block with no role is still taught');
    assert.doesNotMatch(tail, /^Character —|hp \d/m);
    assert.match(taught, /^\? try Who/m, 'Text RPG\'s own lines are taught');
});

test('Text RPG on: a role block\'s line is refused quietly and changes nothing; the values stay and the RPG\'s blocks work again with it off', async t => {
    const host = await world(t);
    host.features.set('text-rpg.on', true);
    const before = health(host);
    await host.send('A blow.', reply('~ dm t0-character — hit | kind: set-health | to: Hurt'));
    assert.equal(health(host), before);
    const refused = host.turn.problems().filter(problem => problem.code === 'FEATURE_OFF');
    assert.equal(refused.length, 1);
    assert.equal(refused[0].quiet, true);
    host.features.set('text-rpg.on', false);
    await host.send('Another.', reply('~ dm t0-character — hit | kind: set-health | to: Hurt'));
    assert.equal(host.turn.problems().filter(problem => problem.code === 'FEATURE_OFF').length, 1, 'with neither on the same line is not refused for its feature (only the first reply\'s refusal stands)');
    assert.match(sentOf(host, 'story_suite_static'), /dm t0-character .*set-health/);
});

test('RPG on, or neither on: the role blocks teach as they did; replay equals live with Text RPG on', async t => {
    const host = await world(t);
    for (const on of ['story-block.rpg', null]) {
        if (on) host.features.set(on, true);
        await host.send('Hello.', 'Quiet.');
        assert.match(sentOf(host, 'story_suite_static'), /dm t2-foes .*set-slot-N/);
        assert.match(sentOf(host, 'story_suite_tail_1'), /Character —|hp \d/);
        host.features.set('story-block.rpg', false);
    }
    host.features.set('text-rpg.on', true);
    await host.send('A blow.', reply('~ dm t0-character — hit | kind: set-health | to: Hurt'));
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live);
    await host.st.loadChat(JSON.parse(JSON.stringify(host.ctx.chat)));
    assert.equal(JSON.stringify(host.head()), live);
});

const HURT = '~ dm t0-character — hit | kind: set-health | to: Hurt';
const quietProblems = host => host.turn.problems().filter(problem => problem.code === 'FEATURE_OFF' && problem.quiet === true);
const same = host => { const live = JSON.stringify(host.head()); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), live); };

test('only the four role blocks pinned: a reply kept under the RPG survives a Re-read once Text RPG is on, and the tail drops the seeded value', async t => {
    const host = await world(t, false);
    host.features.set('story-block.rpg', true);
    const before = health(host);
    await host.send('A blow.', reply(HURT));
    const kept = health(host);
    assert.notEqual(kept, before, 'the RPG keeps the change');
    host.features.set('story-block.rpg', false);
    host.features.set('text-rpg.on', true);
    const at = host.ctx.chat.length - 1;
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(health(host), kept, 'a Re-read keeps what the RPG reply changed');
    same(host);
    await host.send('Next.', 'Quiet.');
    assert.doesNotMatch(sentOf(host, 'story_suite_tail_1'), /Hurt/, 'the quiet block leaves the tail although its value is set');
    assert.doesNotMatch(sentOf(host, 'story_suite_static'), /dm t[0-3]-|Data modules in this story/);
});

test('only the four role blocks pinned, Text RPG on: a fresh line is the quiet FEATURE_OFF, nothing changes, and a middle delete + rebuild equal live', async t => {
    const host = await world(t, false);
    host.features.set('text-rpg.on', true);
    const before = health(host);
    await host.send('One.', 'Quiet.');
    await host.send('A blow.', reply(HURT));
    assert.equal(health(host), before);
    assert.equal(quietProblems(host).length, 1);
    assert.equal(host.turn.problems().filter(problem => problem.code === 'UNKNOWN_KIND').length, 0);
    await host.send('Three.', 'Quiet.');
    await host.st.deleteMessage(host.ctx.chat.length - 3);
    same(host);
});

test('Text RPG, then the RPG on: a Re-read of the refused reply applies it, as for any feature that was off, and agrees with a rebuild', async t => {
    const host = await world(t, false);
    host.features.set('text-rpg.on', true);
    await host.send('A blow.', reply(HURT));
    const before = health(host);
    host.features.set('text-rpg.on', false);
    host.features.set('story-block.rpg', true);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.notEqual(health(host), before, 'the RPG, now on, takes the line on a Re-read');
    same(host);
});

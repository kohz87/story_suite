// The rule mark abilityRenamed (owner, 13 Dec: "Spark jolt" was edited into "Lightning-Manipulation", and the narrator went on writing the old name, so the
// companion gained nothing): a companion's practice or training line by an ability's former name grows the ability it became; live, on replay, and never without the mark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, sai } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';
import { abilityMeant } from '../../../modules/people/domain/ability-meant.js';

const write = async (host, abilities) => {
    const head = await host.sdk.timeline.head({});
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', withYou: true, abilities } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
};
const progress = (host, name) => host.sdk.query('people.skill', { id: 'npc_sai', name })?.progress ?? null;
const problems = host => host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message).join('\n');
const SPARK = { name: 'Spark jolt', description: 'a crack of lightning' };
const MERGED = { name: 'Lightning-Manipulation', description: 'arcs hover around her' };

test('practised as Spark jolt, renamed by the reader: the old name grows the new ability, once a reply; a name they never had does not', async t => {
    const { host, live } = await begin(t);
    await write(host, [SPARK]);
    await host.send('1.', reply('Sai jolts.', '~ practice Spark jolt — a crack | who: Sai'));
    assert.equal(progress(host, 'Spark jolt'), 10);
    await write(host, [MERGED]);
    await host.send('2.', reply('Again.', '~ practice Spark jolt — tighter | who: Sai', '~ practice Lightning-Manipulation — the same | who: Sai', '~ practice Flying — up | who: Sai'));
    assert.equal(progress(host, MERGED.name), 10);
    assert.match(problems(host), /Sai: Lightning-Manipulation already grew in this reply/);
    assert.match(problems(host), /Sai has no ability Flying; not used/);
    live('renamed');
    const before = JSON.stringify(host.head().domains);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), before, 'Re-read == live');
    await host.send('3.', reply('Days.', '~ train Spark jolt | sessions: 1 | who: Sai'));
    assert.equal(progress(host, MERGED.name), 11);
});

test('without the mark the old name is refused, as before', async t => {
    const { host, live } = await begin(t);
    await write(host, [{ name: 'Frost-Manipulation', description: 'rime and ice' }]);
    const restore = unmarked(host, 'abilityRenamed');
    await host.send('1.', reply('Ice.', '~ practice Frost spikes — a crust | who: Sai'));
    restore?.();
    assert.equal(progress(host, 'Frost-Manipulation'), 0);
    assert.match(problems(host), /Sai has no ability Frost spikes; not used/);
    live('unmarked');
});

test('which ability a former name means: their only one by its first distinctive word, or one they once practised; never a guess', () => {
    const named = (...names) => names.map(name => ({ name, description: '' }));
    const told = (name, description) => ({ name, description });
    assert.equal(abilityMeant(named('Frost-Manipulation'), 'Frost spikes', false), 0);
    assert.equal(abilityMeant(named('Tracking', 'Frost-Manipulation'), 'Frost spikes', false), -1, 'never practised, and they have another');
    assert.equal(abilityMeant(named('Tracking', 'Frost-Manipulation'), 'Frost spikes', true), 1);
    assert.equal(abilityMeant(named('Frost aura', 'Frost breath'), 'Frost spikes', true), -1, 'two could be meant');
    assert.equal(abilityMeant(named('Lightning-Manipulation'), 'Spark jolt', false), -1, 'never theirs');
    assert.equal(abilityMeant(named('Lightning-Manipulation'), 'Spark jolt', true), 0);
    assert.equal(abilityMeant(named('Tracking', 'Storm gift'), 'Spark jolt', true), -1);
    assert.equal(abilityMeant([told('Tracking', 'reads prints'), told('Storm gift', 'throws a spark')], 'Spark jolt', true), 1);
    assert.equal(abilityMeant([told('Crossbow bolt', 'a steady aim'), told('Flame-Manipulation', 'throws a bolt of fire')], 'Fire bolt', true), 1, 'a last word shared is no match');
    for (const [have, name] of [['Crossbow bolt', 'Fire bolt'], ['Hand-to-Hand Combat', 'Sleight of Hand'], ['Dwarven language', 'Elven language'], ['Fire breathing', 'Water breathing'], ['Sword Mastery', 'Sword dance'], ['Flame Manipulation', 'Frost Manipulation']]) {
        assert.equal(abilityMeant(named(have), name, false), -1, `${name} is not ${have}`);
    }
    assert.equal(abilityMeant(named('Archery'), 'Swimming', true), -1, 'an ordinary skill taken off is not a renamed one');
    assert.equal(abilityMeant(named('Archery'), 'Common speech', true), -1);
    assert.equal(abilityMeant(undefined, 'Spark jolt', true), -1);
});

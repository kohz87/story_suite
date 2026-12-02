// A companion's ability with a Strain cost and no rank or practice yet: its cost travels through people.dossier's abilitySkills and
// people.skill, so the dossier can show it as a skill row (Novice, 0 / 100).
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin } from './host-setup.js';

test('a Strain-tagged ability with no practice: abilitySkills and people.skill carry its cost; a plain ability carries none', async t => {
    const { host, setAbilities } = await begin(t);
    await setAbilities([
        { name: 'Lightning', description: 'calls it down', rank: 1 },
        { name: 'Guard', description: 'holds the gate', cost: 'straining' },
        { name: 'Charm', description: 'talks anyone round' },
    ]);
    const dossier = host.sdk.query('people.dossier', { id: 'npc_sai' });
    const rowOf = name => dossier.abilitySkills.find(row => row.name === name);
    assert.deepEqual(rowOf('Guard'), { name: 'Guard', rank: 0, progress: 0, cost: 'straining' });
    assert.equal(rowOf('Charm').cost, undefined, 'a plain ability has no cost to carry');
    assert.equal(host.sdk.query('people.skill', { id: 'npc_sai', name: 'Guard' }).cost, 'straining');
});

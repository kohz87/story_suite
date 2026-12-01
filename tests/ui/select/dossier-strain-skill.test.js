// The dossier selector shows a companion's Strain-tagged ability with no rank or practice as a skill row (Novice, 0 / 100, with its
// description as any skill row has); a plain ability gets no meter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDossier } from '../../../ui/select/dossier.js';

const dossier = {
    name: 'Sai',
    abilities: [{ name: 'Guard', description: 'holds the gate' }, { name: 'Charm', description: 'talks anyone round' }],
    abilitySkills: [{ name: 'Guard', rank: 0, progress: 0, cost: 'straining' }, { name: 'Charm', rank: 0, progress: 0 }],
};

test('a Strain-tagged ability with no rank or practice reads as Novice, 0 / 100', () => {
    const vm = selectDossier({ dossier });
    const row = vm.abilities.find(each => each.name === 'Guard');
    assert.equal(row.rank, 'Novice');
    assert.equal(row.value, 0);
    assert.equal(row.max, 100);
    assert.equal(row.line, 'holds the gate', 'a skill row keeps its description beside the meter, as any skill row does');
    assert.ok(vm.profile.abilities.some(([label]) => label === 'Guard · Novice, 0 / 100'), JSON.stringify(vm.profile.abilities));
});

test('a plain ability with no cost stays a plain row with its description', () => {
    const vm = selectDossier({ dossier });
    const row = vm.abilities.find(each => each.name === 'Charm');
    assert.equal(row.value, undefined);
    assert.equal(row.line, 'talks anyone round');
});

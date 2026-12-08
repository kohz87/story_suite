// The dossier selector shows every ability with its rank word (Novice included) and its practice out of 100, and no Strain tag (owner, 5 Dec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { selectDossier } from '../../../ui/select/dossier.js';
import { abilitiesSection } from '../../../ui/tabs/people/dossier-view/abilities.js';

const dossier = {
    name: 'Sai',
    abilities: [{ name: 'Guard', description: 'holds the gate', cost: 'straining' }, { name: 'Charm', description: 'talks anyone round' }, { name: 'Lightning', description: 'calls it down', rank: 2 }],
    abilitySkills: [{ name: 'Guard', rank: 0, progress: 0, cost: 'straining' }, { name: 'Charm', rank: 0, progress: 0 }, { name: 'Lightning', rank: 2, progress: 40 }],
};

test('every ability row carries its rank word and practice, Novice included', () => {
    const vm = selectDossier({ dossier });
    assert.deepEqual(vm.abilities, [
        { name: 'Guard', rank: 'Novice', value: 0, max: 100, line: 'holds the gate' },
        { name: 'Charm', rank: 'Novice', value: 0, max: 100, line: 'talks anyone round' },
        { name: 'Lightning', rank: 'Adept', value: 40, max: 100, line: 'calls it down' },
    ]);
    assert.deepEqual(vm.profile.abilities.map(([label]) => label), ['Guard · Novice, 0 / 100', 'Charm · Novice, 0 / 100', 'Lightning · Adept, 40 / 100']);
    assert.ok(!JSON.stringify(vm.abilities).includes('straining'));
});

test('a stored row with no skill numbers at all still reads as Novice, 0 / 100, and its description stays on the sheet', () => {
    installFakeDom();
    const vm = selectDossier({ dossier: { name: 'Sai', abilities: [{ name: 'Charm', description: 'talks anyone round' }] } });
    assert.deepEqual(vm.abilities, [{ name: 'Charm', rank: 'Novice', value: 0, max: 100, line: 'talks anyone round' }]);
    const section = abilitiesSection(vm);
    assert.equal(section.querySelector('.dabr').textContent, 'Novice');
    assert.equal(section.querySelector('.dabv').textContent, '0 / 100');
    assert.equal(section.querySelector('.dabl').textContent, 'talks anyone round');
});

test('a Legend ability has no practice to gain: its rank alone, no bar and no "x / 100"', () => {
    installFakeDom();
    const vm = selectDossier({ dossier: { name: 'Sai', abilities: [{ name: 'Charm', description: 'talks anyone round', rank: 6 }] } });
    assert.deepEqual(vm.abilities, [{ name: 'Charm', rank: 'Legend', line: 'talks anyone round' }]);
    assert.deepEqual(vm.profile.abilities.map(([label]) => label), ['Charm · Legend']);
    const section = abilitiesSection(vm);
    assert.equal(section.querySelector('.dabr').textContent, 'Legend');
    assert.deepEqual([section.querySelector('.dabb'), section.querySelector('.dabv')], [null, null]);
});

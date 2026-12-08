// A companion's practice shows on their dossier sheet (as the rank and progress a roll reads) without touching the editable ability rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, sai } from './host-setup.js';
import { selectDossier } from '../../../ui/select/dossier.js';

test('practice moves the sheet\'s skill row, and the stored ability rows stay the base', async t => {
    const { host } = await begin(t);
    const base = JSON.stringify(host.sdk.query('people.dossier', { id: 'npc_sai' }).abilities);
    for (const n of [1, 2, 3]) await host.send(`${n}.`, reply('Sai calls it down.', `? check Lightning — the gate ${n} | who: Sai | dc: hard`));
    const dossier = host.sdk.query('people.dossier', { id: 'npc_sai' });
    const skill = sai(host);
    assert.ok(skill.progress > 0, 'practice was counted');
    assert.equal(JSON.stringify(dossier.abilities), base);
    const shown = selectDossier({ dossier }).profile.abilities.find(([name]) => /^Lightning/.test(name))[0];
    assert.match(shown, new RegExp(`, ${skill.progress} / 100$`));
    const row = selectDossier({ dossier }).abilities.find(r => r.name === 'Lightning');
    assert.equal(row.rank, 'Apprentice');
    assert.equal(row.value, skill.progress);
    assert.equal(row.max, 100);
});

test('an ability never practised shows Novice, 0 / 100 beside a practised one', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Sai calls it down.', '? check Lightning — the gate | who: Sai | dc: hard'));
    const dossier = host.sdk.query('people.dossier', { id: 'npc_sai' });
    const withPlain = { ...dossier, abilities: [...dossier.abilities, { name: 'Charm', description: 'talks anyone round' }], abilitySkills: [...dossier.abilitySkills, { name: 'Charm', rank: 0, progress: 0 }] };
    const rows = selectDossier({ dossier: withPlain }).abilities;
    const charm = rows.find(r => r.name === 'Charm');
    assert.deepEqual(charm, { name: 'Charm', rank: 'Novice', value: 0, max: 100, line: 'talks anyone round' });
    assert.ok(rows.find(r => r.name === 'Lightning').value > 0);
});

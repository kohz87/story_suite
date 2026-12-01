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

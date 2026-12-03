import test from 'node:test';
import assert from 'node:assert/strict';
import { EDITOR_SECTIONS, sectionSummary } from '../../modules/people/tools/editor-sections-map.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runEditorHostScenario } from './editor-host.mjs';

// The edit window's sections (owner's approved mock, 3 Dec) find the editor's controls by id: every id they name is in the editor, and every
// control the editor has is in a section (or a group a section keeps whole), so nothing the Save reads is out of view.
const ids = EDITOR_SECTIONS.flatMap(section => section.items).map(item => item.sel).filter(sel => sel.startsWith('#')).map(sel => sel.slice(1));
const blocks = EDITOR_SECTIONS.flatMap(section => section.items).filter(item => item.kind === 'block').map(item => item.sel.slice(1));

test('every control the sections name is in the editor, and every editor control is placed', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pes-'));
    process.env.SECTIONS_OUT = path.join(dir, 'editor.html');
    runEditorHostScenario('sections', async () => {
        const runtime = globalThis.NPCStateDelta;
        mockState.quietResponder = async () => JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', mood: 'calm', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named companion', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 } }] });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'Who is at the gate?' });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'Yunyun, the adventurer, waits at the gate.', swipe_id: 0, swipes: ['Yunyun, the adventurer, waits at the gate.'] });
        await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(mockState.context.chat.length - 1)));
        await sleep(200);
        const id = runtime.getDossierState().npcs.find(npc => npc.name === 'Yunyun').id;
        let mounted = null;
        await runtime.openEditor(id, { mount: spec => { mounted = spec; return { el: { isConnected: true }, close: () => {} }; } });
        await sleep(30);
        (await import('node:fs')).writeFileSync(process.env.SECTIONS_OUT, String(mounted.content.innerHTML));
    });
    const html = fs.readFileSync(process.env.SECTIONS_OUT, 'utf8');
    fs.rmSync(dir, { recursive: true, force: true });
    const inEditor = new Set([...html.matchAll(/id="(people_edit_[a-z_]+)"/g)].map(match => match[1]));
    // (the hosted-only controls: hidden notes, meter preset, limits, milestones are not in this host's editor)
    const hostedOnly = new Set(['people_edit_secrets', 'people_edit_meter_track', 'people_edit_meter_limits', 'people_edit_milestones', 'people_edit_level']);
    for (const id of ids) if (!hostedOnly.has(id)) assert.ok(inEditor.has(id), `${id} is in the editor`);
    // a control is placed when a section names it or it sits inside a group a section keeps whole
    const inBlock = new Set();
    for (const block of blocks) {
        const at = html.indexOf(`class="${block}`) >= 0 ? html.indexOf(`class="${block}`) : html.indexOf(`${block}"`);
        if (at < 0) continue;
        const end = html.indexOf(block === 'ppl-editor-portrait-overrides' ? '</details>' : '</div>', at);
        for (const match of html.slice(at, end).matchAll(/id="(people_edit_[a-z_]+)"/g)) inBlock.add(match[1]);
    }
    const named = new Set(ids);
    const loose = [...inEditor].filter(id => !named.has(id) && !inBlock.has(id));
    assert.deepEqual(loose, [], 'every editor control is in a section');
});

test('a shut section shows a short summary of what it holds', () => {
    const values = { '#people_edit_species': 'azure dragon', '#people_edit_gender': 'female', '#people_edit_apparent_age': '~13', '#people_edit_memories': 'a\nb\nc', '#people_edit_key_relationships': 'Rav — anchor', '#people_edit_trust': '3' };
    const v = sel => values[sel] ?? '';
    const on = sel => sel === '#people_edit_with_you';
    assert.equal(sectionSummary('who', v, on), 'azure dragon · female · looks ~13');
    assert.equal(sectionSummary('story', v, on), '3 memories · 1 tie');
    assert.equal(sectionSummary('feelings', v, on), 'trust 3');
    assert.equal(sectionSummary('now', v, on), 'travelling with you');
});

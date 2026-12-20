// The real host the skills tests run on: Checks and Skills, a stand-in for NPC State's identity query, one reader skill (Archery, Adept) and one
// companion (Sai, with Lightning).
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

const SAI = 'np_sai00001';
// NPC State's identity query, as its adapter answers it on the page (not started in Node).
const identity = {
    id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
    queries: { 'npc.identity': (_state, args) => (args?.id === SAI || String(args?.name ?? '').toLowerCase() === 'sai' ? { id: SAI, nativeKey: 'npc_sai', name: 'Sai' } : null) },
};

export const reply = (text, ...lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
export const skills = host => Object.fromEntries(host.sdk.query('skills.list', {}).map(row => [row.name, [row.rankName, row.progress]]));
export const sai = host => host.sdk.query('people.skill', { id: 'npc_sai', name: 'lightning' });
export const checks = host => host.sdk.query('checks.recent', {}).slice().reverse();
export const added = row => row.parts.map(part => [part.reason, part.amount]);

export async function begin(t, extra = []) {
    const host = await createHost({ modules: [identity, checksModule, skillsModule, ...extra] });
    t.after(() => host.close());
    await host.send('Hello.', 'The road is quiet.');
    const made = await host.sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept', cost: 'straining' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    const setAbilities = async abilities => {
        const head = await host.sdk.timeline.head({});
        const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', abilities } } } }, { cause: 'ui' });
        assert.equal(stored.ok, true, stored.message);
    };
    await setAbilities([{ name: 'Lightning', description: 'calls it down', rank: 1 }]);
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live, setAbilities };
}

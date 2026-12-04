// A pack person renamed by a story line before or in the reply that meets them: the meeting step (npc.tick) finds their dossier by its pack key, so their
// meters stay one entry under the new name and none is made again under the pack name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';

const ENTRY = { id: 'torka', name: 'Torka', aliases: ['Bloodsong'], kind: 'person', about: 'frontier berserker', look: 'Broad.', personality: 'Loud.', level: 5, start: { goal: 'Clear the camps.' }, meters: { trust: 10 } };
// A stand-in for Story Director's cast: the met, and with { present: true } the unmet the reply's scene has.
const castModule = {
    id: 'story-director', name: 'Story Director stand-in (cast)',
    features: [{ id: 'story-director.world-events', label: 'World events', describe: 'x', default: false }],
    domains: { zzcast: { initial: () => ({ met: false }) } },
    commands: { 'zz.meet': ctx => { ctx.draft('zzcast').met = true; return { summary: 'met' }; } },
    queries: {
        'director.cast': (state, args, tools) => {
            const met = state?.domains?.zzcast?.met === true;
            const scene = (() => { try { return tools.query('scene.present', {}); } catch { return []; } })();
            const here = (Array.isArray(scene) ? scene : []).some(name => ['torka', 'bloodsong'].includes(String(name?.name ?? name).toLowerCase()));
            if (!met && !(args?.present === true && here)) return [];
            return [{ key: 'ersveil:torka', pack: 'ersveil', id: 'torka', name: 'Torka', aliases: ['Bloodsong'], met: met ? { on: null, where: 'Bluewatch' } : null, alive: true, entry: structuredClone(ENTRY) }];
        },
    },
};
const make = () => suite({ lines: true, levelOn: true, modules: [castModule], records: {} });
const people = s => s.host.head().domains.people;
const snap = s => JSON.stringify(people(s));
const meters = s => Object.entries(people(s).bonds.npcs).map(([key, entry]) => [key, entry.name, entry.meters.trust]);
async function same(s) {
    const live = snap(s);
    s.host.store.rebuild();
    assert.equal(snap(s), live, 'rebuild');
    await s.host.turn.onChatChanged();
    assert.equal(snap(s), live, 'reload');
}
function one(s, name, trust) {
    assert.deepEqual(Object.keys(people(s).npcs), ['npc_torka']);
    assert.equal(people(s).npcs.npc_torka.name, name);
    assert.deepEqual(meters(s), [['npc_torka', name, trust]]);
    assert.ok(people(s).bonds.cast['ersveil:torka'], 'the meeting is noted');
}

test('met and renamed in the same reply: one meter entry, under the new name', async () => {
    const s = await make();
    await s.host.sdk.command('zz.meet', {});
    await s.say(['~ npc Torka | name: Kesh']);
    one(s, 'Kesh', 10);
    await s.say(['~ npc Torka | trust: up']);
    one(s, 'Kesh', 11);
    await same(s);
});

test('made while only present, renamed, met at a later reply: one meter entry', async () => {
    const s = await make();
    await s.say(['+ present Torka', '~ npc Torka | name: Kesh']);
    await s.host.sdk.command('zz.meet', {});
    await s.say(['~ npc Kesh | trust: up']);
    await s.say([]);
    one(s, 'Kesh', 11);
    await same(s);
});

test('met in the reply that only adds another name: one meter entry, as before', async () => {
    const s = await make();
    await s.host.sdk.command('zz.meet', {});
    await s.say(['~ npc Torka | aka: Kesh']);
    one(s, 'Torka', 10);
    await same(s);
});

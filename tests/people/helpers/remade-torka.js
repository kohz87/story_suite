// Shared by the remade-pack-person tests (dossier-refill, dossier-refill-lapse): a stand-in for Story Director's cast, readers over the people
// slice, reload == rebuild == live, and the story that leaves a pack person remade without their profile.
import assert from 'node:assert/strict';
import { suite } from './pacing-suite.js';
import { createStore } from '../../../core/store.js';
import { createCommandBus } from '../../../core/commands.js';

const ENTRY = {
    id: 'torka', name: 'Torka', aliases: ['Bloodsong'], kind: 'person', role: 'frontier berserker', look: 'Broad.', wears: 'Furs.', voice: 'Booming.', personality: 'Loud.',
    history: 'Came north alone.', abilities: [{ name: 'War cry', rank: 'Expert' }], keepsakes: [{ name: 'Bone ring' }], start: { place: 'bluewatch', goal: 'Clear the orc camps.' },
    stages: [{ name: 'Shield friend', meter: 'trust', at: 20 }], meters: { trust: 10, affection: 5 },
};
const LISTED = { pack: 'ersveil', eid: 'torka', name: 'Torka', aliases: ['Bloodsong'] };
const ID = 'npc_torka';

// A stand-in for Story Director's cast. `flags.installed` false: the pack is gone, so no entry comes with an answer; `flags.entry`: another entry than ENTRY.
function castModule(flags) {
    return {
        id: 'story-director', name: 'Cast stand-in',
        features: [{ id: 'story-director.world-events', label: 'World events', describe: 'The world switch (a stand-in).', default: false }],
        domains: { cast: { initial: () => ({ people: { 'ersveil:torka': { ...LISTED } }, notes: {} }) } },
        commands: {},
        queries: {
            'director.cast': (state, args, tools) => {
                const scene = (() => { try { return tools.query('scene.present', {}); } catch { return []; } })();
                const here = (Array.isArray(scene) ? scene : []).some(name => String(name?.name ?? name).toLowerCase() === 'torka');
                const named = String(args?.named ?? '').toLowerCase() === 'torka';
                if (!(args?.present === true && here) && !named) return [];
                return [{ key: 'ersveil:torka', pack: 'ersveil', id: 'torka', name: 'Torka', aliases: ['Bloodsong'], met: null, alive: true, ...(flags.installed ? { entry: structuredClone(flags.entry ?? ENTRY) } : {}) }];
            },
        },
    };
}

const people = s => s.host.head().domains.people;
const torka = s => people(s).npcs[ID];
const snap = s => JSON.stringify(s.host.head().domains);
const problems = s => (s.host.store.problems?.() ?? []).map(item => item.message ?? item.code);
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const drop = (s, at) => quiet(async () => { await s.host.st.deleteMessage(at); await s.host.st.deleteMessage(at - 1); });
const fills = s => s.host.store.receipts().filter(entry => entry.receipt.type === 'npc.refill').map(entry => entry.index);
function reloaded(s) {
    const r = s.host.registry;
    const validate = (state, names) => names.flatMap(name => { const fn = r.validator(name); const out = typeof fn === 'function' ? fn(state?.domains?.[name], state) : []; return Array.isArray(out) ? out.map(String) : []; });
    const store = createStore({ chat: () => structuredClone(s.host.ctx.chat), metadata: () => structuredClone(s.host.ctx.chatMetadata ?? {}), save: () => {}, validate, scratch: n => r.scratch(n), seed: n => r.deferredInitial(n), holders: n => r.holders(n) });
    createCommandBus({ store, registry: r, settings: id => s.host.sdk.settings(id) });
    store.ensureInitial(r.initialState());
    return store;
}
function same(s, why) {
    const live = snap(s);
    assert.equal(JSON.stringify(reloaded(s).head().domains), live, `reload == live: ${why}`);
    s.host.store.rebuild();
    assert.equal(snap(s), live, `rebuild == live: ${why}`);
}

// The meeting reply, then a goal and a trust move with a memory; the meeting is deleted, so Torka is remade empty.
async function story({ later = ['~ npc Torka | trust: +1 | why: you carried the packs'], entry = null } = {}) {
    const flags = { installed: true, entry };
    const s = await suite({ lines: true, levelOn: true, modules: [castModule(flags)], records: {} });
    const at = await s.say(['+ present Torka', '~ npc Torka | trust: +1']);
    await s.say(['~ npc Torka | goal: bring the convoy home']);
    await s.say(later);
    const met = structuredClone(torka(s));
    assert.equal(met.role, ENTRY.role);
    assert.deepEqual(fills(s), [], 'a dossier made from the pack is never filled again');
    await drop(s, at);
    assert.equal(torka(s).role, '', 'remade without the profile');
    assert.equal(torka(s).castFrom.met, undefined);
    return { s, flags, at, met };
}

function assertProfile(s) {
    const record = torka(s);
    assert.equal(record.role, ENTRY.role);
    assert.equal(record.overallAppearance, ENTRY.look);
    assert.equal(record.appearance, 'Broad; Furs.');
    assert.equal(record.speech, ENTRY.voice);
    assert.equal(record.background, ENTRY.history);
    assert.equal(record.level, undefined, 'the pack Level is retired');
    assert.equal(record.abilities[0].rank, 3, 'rank from the pack word');
    assert.equal(record.abilities[0].name, 'War cry');
    assert.equal(record.keepsakes[0].name, 'Bone ring');
    assert.equal(record.castFrom.stages.length, 1);
    assert.ok(record.castFrom.met);
    assert.equal(record.castFrom.first.speech, ENTRY.voice);
}

export { ENTRY, ID, castModule, people, torka, snap, problems, quiet, drop, fills, same, story, assertProfile };

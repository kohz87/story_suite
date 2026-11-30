// A pack person remade after the reply that made their dossier was deleted (dossier-middle-delete.test.js) gets their pack profile back: a later reply's
// `npc.refill` step fills the empty fields and the meters that never moved, once, and the step belongs to that reply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { createStore } from '../../core/store.js';
import { createCommandBus } from '../../core/commands.js';

const ENTRY = {
    id: 'torka', name: 'Torka', aliases: ['Bloodsong'], kind: 'person', role: 'frontier berserker', look: 'Broad.', wears: 'Furs.', voice: 'Booming.', personality: 'Loud.',
    history: 'Came north alone.', level: 5, abilities: [{ name: 'War cry' }], keepsakes: [{ name: 'Bone ring' }], start: { place: 'bluewatch', goal: 'Clear the orc camps.' },
    stages: [{ name: 'Shield friend', meter: 'trust', at: 20 }], meters: { trust: 10, affection: 5 },
};
const LISTED = { pack: 'ersveil', eid: 'torka', name: 'Torka', aliases: ['Bloodsong'] };
const ID = 'npc_torka';

// A stand-in for Story Director's cast. `flags.installed` false: the pack is gone, so no entry comes with an answer.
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
                return [{ key: 'ersveil:torka', pack: 'ersveil', id: 'torka', name: 'Torka', aliases: ['Bloodsong'], met: null, alive: true, ...(flags.installed ? { entry: structuredClone(ENTRY) } : {}) }];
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
async function story({ later = ['~ npc Torka | trust: +1 | why: you carried the packs'] } = {}) {
    const flags = { installed: true };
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
    assert.equal(record.level, 5);
    assert.equal(record.abilities[0].name, 'War cry');
    assert.equal(record.keepsakes[0].name, 'Bone ring');
    assert.equal(record.castFrom.stages.length, 1);
    assert.ok(record.castFrom.met);
    assert.equal(record.castFrom.first.speech, ENTRY.voice);
}

test('a later reply where they are present fills the profile; later goals and memories stay; a moved meter keeps its value, an unmoved one starts from the pack', async () => {
    const { s, met } = await story();
    const at = await s.say(['+ present Torka']);
    assert.deepEqual(problems(s), []);
    assertProfile(s);
    for (const field of ['role', 'overallAppearance', 'appearance', 'speech', 'personality', 'background', 'level', 'abilities', 'keepsakes', 'location', 'aliases']) assert.deepEqual(torka(s)[field], met[field], `${field} as the first meeting made it`);
    assert.equal(torka(s).goal, 'bring the convoy home', 'the later goal, not the pack\'s');
    assert.equal(torka(s).castFrom.first.goal, undefined);
    assert.deepEqual(torka(s).memories, ['you carried the packs']);
    assert.equal(people(s).bonds.npcs[ID].meters.trust, 12);
    assert.equal(people(s).bonds.npcs[ID].meters.affection, 5);
    assert.equal(torka(s).relationship.trust, 0, 'the dossier\'s own number of a moved meter is left');
    assert.equal(torka(s).relationship.affection, 5);
    assert.deepEqual(fills(s), [at]);
    same(s, 'fill');
    await s.say(['+ present Torka']);
    assert.deepEqual(fills(s), [at], 'filled once');
});

test('what the filling reply\'s own lines wrote stays, and a line that only names them is enough', async () => {
    const { s } = await story();
    await s.say(['~ npc Torka | level: 7 | goal: rest | affection: +1']);
    assert.equal(torka(s).level, 7);
    assert.equal(torka(s).goal, 'rest');
    assert.equal(torka(s).role, ENTRY.role);
    assert.equal(people(s).bonds.npcs[ID].meters.affection, 1, 'this reply\'s own move is not overwritten');
    assert.deepEqual(problems(s), []);
    same(s, 'fill with lines');
});

test('a reply that neither names them nor has them present fills nothing', async () => {
    const { s } = await story();
    await s.say(['~ npc Oren | goal: rest']);
    assert.equal(torka(s).role, '');
    assert.deepEqual(fills(s), []);
});

test('a swipe of the filling reply takes the fill back and the new swipe fills again; so does a Re-read of it', async () => {
    const { s } = await story();
    const at = await s.say(['+ present Torka']);
    await s.swipe(['~ npc Oren | goal: rest', '- present Torka']);
    assert.equal(torka(s).role, '', 'the other swipe does not see them');
    same(s, 'swipe away');
    await s.swipe(['+ present Torka']);
    assertProfile(s);
    same(s, 'swipe');
    const filled = structuredClone(people(s));
    assert.equal((await quiet(() => s.host.sdk.reread(at))).ok, true);
    assertProfile(s);
    assert.deepEqual(people(s).npcs, filled.npcs);
    assert.deepEqual(people(s).bonds.npcs, filled.bonds.npcs);
    assert.deepEqual(problems(s), []);
    same(s, 'Re-read');
});

test('deleting the filling reply takes the fill back; later changes stay and the next reply fills again', async () => {
    const { s } = await story();
    const at = await s.say(['+ present Torka']);
    await s.say(['~ npc Torka | goal: sail north']);
    await drop(s, at);
    assert.deepEqual(problems(s), []);
    assert.equal(torka(s).goal, 'sail north');
    same(s, 'fill reply deleted');
    await s.say(['+ present Torka']);
    assertProfile(s);
    assert.equal(torka(s).goal, 'sail north');
    same(s, 'filled again');
});

test('a fill is enough to remake them when the earlier lines that named them are deleted', async () => {
    const { s } = await story({ later: ['~ npc Oren | goal: rest'] });
    const at = s.host.store.headIndex() - 2;   // the goal reply: the only line that named Torka after the meeting
    await s.say(['+ present Torka']);
    await drop(s, at);
    assert.deepEqual(problems(s), []);
    assert.equal(torka(s)?.role, ENTRY.role);
    same(s, 'remade at the fill');
});

test('with the pack removed nothing is filled and nothing errors; once it is back the next reply fills', async () => {
    const { s, flags } = await story();
    flags.installed = false;
    await s.say(['+ present Torka', '~ npc Torka | goal: rest']);
    assert.equal(torka(s).role, '');
    assert.equal(torka(s).goal, 'rest');
    assert.deepEqual(fills(s), []);
    assert.deepEqual(problems(s), []);
    same(s, 'pack removed');
    flags.installed = true;
    await s.say(['+ present Torka']);
    assert.equal(torka(s).role, ENTRY.role);
});

test('a generated person remade the same way is left as they are', async () => {
    const s = await suite({ lines: true, modules: [castModule({ installed: true })], records: {} });
    const at = await s.say(['+ npc Ilse Marrow | trapper | grey braid']);
    await s.say(['~ npc Ilse Marrow | goal: hunt']);
    await drop(s, at);
    await s.say(['+ present Ilse Marrow', '~ npc Ilse Marrow | mood: tired']);
    assert.equal(people(s).npcs['npc_ilse-marrow'].role, '');
    assert.deepEqual(fills(s), []);
    assert.deepEqual(problems(s), []);
    same(s, 'generated');
});

test('beside a look a later reply wrote, only the pack\'s clothing is taken, and a field the reader locked stays empty', async () => {
    const { refillFields } = await import('../../modules/people/dossier/cast-dossier-parts/refill.js');
    const castFrom = { key: 'ersveil:torka', pack: 'ersveil', id: 'torka' };
    const packed = { overallAppearance: 'Broad.', appearance: 'Broad; Furs.', speech: 'Booming.', role: 'berserker', castFrom: { ...castFrom, goal: '', routine: '', met: { on: '', where: '' }, first: { appearance: 'Furs.', overallAppearance: 'Broad.', speech: 'Booming.' } } };
    const out = refillFields({ overallAppearance: 'Scarred now.', appearance: '', speech: '', role: 'guard', manualProfileFields: ['speech'], castFrom }, packed);
    assert.equal(out.appearance, 'Furs.');
    assert.equal(out.overallAppearance, undefined);
    assert.equal(out.speech, undefined);
    assert.equal(out.role, undefined);
    assert.deepEqual(out.castFrom.first, { appearance: 'Furs.' });
});

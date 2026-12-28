// A middle delete of the reply that made a person's dossier, usually the first meeting: the later replies' story lines for them used to
// be skipped whole with Problem rows. Replay rule (i) now remakes the dossier from the chat alone (modules/people/domain/dossier-holder.js):
// the name from the receipt of the first surviving story line that names them, a pack person's identity from the chat's cast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { createStore } from '../../core/store.js';
import { createCommandBus } from '../../core/commands.js';

// A stand-in for Story Director's cast: the `cast` domain lists the pack's person before any meeting (as cast.sync does), and the
// meeting is the reply's own scene naming them.
const ENTRY = { id: 'torka', name: 'Torka', aliases: ['Bloodsong'], kind: 'person', role: 'frontier berserker', look: 'Broad.', personality: 'Loud.', level: 5, start: { place: 'bluewatch', goal: 'Clear the orc camps.' }, meters: { trust: 10 } };
const LISTED = { pack: 'ersveil', eid: 'torka', name: 'Torka', aliases: ['Bloodsong'] };
const castModule = {
    id: 'story-director', name: 'Cast stand-in',
    features: [{ id: 'story-director.world-events', label: 'World events', describe: 'The world switch (a stand-in).', default: false }],
    domains: { cast: { initial: () => ({ people: { 'ersveil:torka': { ...LISTED } }, notes: {} }) } },
    commands: {},
    queries: {
        'director.cast': (state, args, tools) => {
            const scene = (() => { try { return tools.query('scene.present', {}); } catch { return []; } })();
            const here = (Array.isArray(scene) ? scene : []).some(name => ['torka', 'bloodsong'].includes(String(name?.name ?? name).toLowerCase()));
            if (args?.present !== true || !here) return [];
            return [{ key: 'ersveil:torka', pack: 'ersveil', id: 'torka', name: 'Torka', aliases: ['Bloodsong'], met: null, alive: true, entry: structuredClone(ENTRY) }];
        },
    },
};
const PACK = { meet: ['+ present Torka', '~ npc Torka | trust: +1'], name: 'Torka', id: 'npc_torka', options: () => ({ lines: true, levelOn: true, modules: [castModule], records: {} }) };
const MADE = { meet: ['+ npc Ilse Marrow | trapper | grey braid', '~ npc Ilse Marrow | trust: +1'], name: 'Ilse Marrow', id: 'npc_ilse-marrow', options: () => ({ lines: true, records: {} }) };

const people = s => s.host.head().domains.people;
const snap = s => JSON.stringify(s.host.head().domains);
const problems = s => (s.host.store.problems?.() ?? []).map(item => item.message ?? item.code);
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const drop = (s, at) => quiet(async () => { await s.host.st.deleteMessage(at); await s.host.st.deleteMessage(at - 1); });
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
// A second store over a copy of the chat, as a reload makes it (with the holders unless `plain`).
const reloaded = (s, { plain = false } = {}) => {
    const r = s.host.registry;
    const validate = (state, names) => names.flatMap(name => { const fn = r.validator(name); const out = typeof fn === 'function' ? fn(state?.domains?.[name], state) : []; return Array.isArray(out) ? out.map(String) : []; });
    const store = createStore({ chat: () => structuredClone(s.host.ctx.chat), metadata: () => structuredClone(s.host.ctx.chatMetadata ?? {}), save: () => {}, validate, scratch: n => r.scratch(n), seed: n => r.deferredInitial(n), ...(plain ? {} : { holders: n => r.holders(n) }) });
    createCommandBus({ store, registry: r, settings: id => s.host.sdk.settings(id) });
    store.ensureInitial(r.initialState());
    return store;
};
const sameReload = (s, why) => assert.equal(JSON.stringify(reloaded(s).head().domains), snap(s), why);

// The meeting reply (kept as `at`), then three replies with a goal, a meter move with a memory, and a memory line.
async function story(who) {
    const s = await suite(who.options());
    const at = await s.say(who.meet);
    await s.say([`~ npc ${who.name} | goal: bring the convoy home | mood: tired`]);
    await s.say([`~ npc ${who.name} | trust: +1 | why: you carried her pelts`]);
    const last = await s.say([`~ memory ${who.name} | She saw the fire`]);
    assert.ok(people(s).npcs[who.id], 'the meeting made the dossier');
    return { s, at, last };
}

for (const [kind, who] of [['a pack person', PACK], ['a generated person', MADE]]) {
    test(`${kind}: deleting the first-meeting reply keeps the later goal, memories, meter move and bond`, async () => {
        const { s, at } = await story(who);
        await drop(s, at);
        assert.deepEqual(problems(s), [], 'no block is skipped');
        const record = people(s).npcs[who.id];
        assert.equal(record?.name, who.name);
        assert.equal(record.goal, 'bring the convoy home');
        assert.equal(record.mood, 'a little hopeless', 'a mood word pulls each axis one step toward it (rule mark moodMoves)');
        assert.deepEqual(record.memories, ['you carried her pelts', 'She saw the fire']);
        assert.deepEqual(people(s).order, [who.id]);
        assert.equal(people(s).bonds.npcs[who.id].name, who.name);
        // A meter move is stored as the number it set, so the last move's trust stands (the pack person's started from the pack's 10).
        assert.equal(people(s).bonds.npcs[who.id].meters.trust, who === PACK ? 12 : 2);
        if (who === PACK) {
            assert.deepEqual(record.castFrom, { key: 'ersveil:torka', pack: 'ersveil', id: 'torka' });
            assert.deepEqual(record.aliases, ['Bloodsong']);
        } else assert.equal(record.castFrom, undefined);
        same(s, 'rebuild == live');
        sameReload(s, 'reload == live');
    });

    test(`${kind}: after the delete, a swipe of the last reply and new lines find the one dossier; so does a Re-read of a later reply`, async () => {
        const { s, at, last } = await story(who);
        await drop(s, at);
        await s.swipe([`~ npc ${who.name} | goal: sail north`]);
        assert.equal(people(s).npcs[who.id].goal, 'sail north');
        same(s, 'swipe: rebuild == live');
        sameReload(s, 'swipe: reload == live');
        await s.say([`~ npc ${who.name} | trust: +1`]);
        assert.deepEqual(Object.keys(people(s).npcs), [who.id], 'nobody is made twice');
        assert.deepEqual(Object.keys(people(s).bonds.npcs), [who.id]);
        // (`last - 4`: the meter and memory reply, after the one whose line remakes them)
        assert.equal((await quiet(() => s.host.sdk.reread(last - 4))).ok, true);
        assert.deepEqual(Object.keys(people(s).npcs), [who.id]);
        assert.ok(people(s).npcs[who.id].memories.includes('you carried her pelts'));
        same(s, 'Re-read: rebuild == live');
        sameReload(s, 'Re-read: reload == live');
    });

    // The documented limit: a Re-read is a live command, told on a state without the person, so its line is refused; the next kept reply remakes them.
    test(`${kind}: a Re-read of the reply whose line remade them drops that line; the next reply remakes them`, async () => {
        const { s, at } = await story(who);
        await drop(s, at);
        assert.equal(people(s).npcs[who.id].goal, 'bring the convoy home');
        assert.equal((await quiet(() => s.host.sdk.reread(at))).ok, true);
        assert.equal(people(s).npcs[who.id]?.name, who.name);
        assert.equal(people(s).npcs[who.id].goal, '', 'the re-read reply\'s own line is refused');
        assert.deepEqual(people(s).npcs[who.id].memories, ['you carried her pelts', 'She saw the fire']);
        assert.deepEqual(people(s).order, [who.id]);
        same(s, 'rebuild == live');
        sameReload(s, 'reload == live');
    });

    test(`${kind}: an edited Re-read that takes out the meeting lines keeps the later replies' changes too`, async () => {
        const { s, at } = await story(who);
        s.host.ctx.chat[at].mes = 'The story goes on.';
        assert.equal((await quiet(() => s.host.sdk.reread(at))).ok, true);
        assert.equal(people(s).npcs[who.id]?.goal, 'bring the convoy home');
        assert.deepEqual(people(s).npcs[who.id].memories, ['you carried her pelts', 'She saw the fire']);
        same(s, 'rebuild == live');
        sameReload(s, 'reload == live');
    });

    test(`${kind}: only meter lines later (nothing writes the dossier itself) still remake both`, async () => {
        const s = await suite(who.options());
        const at = await s.say(who.meet);
        await s.say([`~ npc ${who.name} | trust: +1`]);
        await drop(s, at);
        assert.deepEqual(problems(s), []);
        assert.equal(people(s).npcs[who.id]?.name, who.name);
        assert.ok(people(s).bonds.npcs[who.id]);
        same(s, 'rebuild == live');
        sameReload(s, 'reload == live');
    });

    test(`${kind}: receipts without their data (old carriers) remake the same dossier`, async () => {
        const { s, at } = await story(who);
        await drop(s, at);
        for (const message of s.host.ctx.chat) for (const record of [message.extra?.storySuite]) for (const receipt of record?.receipts ?? []) delete receipt.data;
        sameReload(s, 'reload == live without receipt data');
    });
}

test('a delete that removes every mention: the person is gone, nothing is remade, and later replies about others are whole', async () => {
    const s = await suite({ lines: true });
    const at = await s.say(['+ npc Ilse Marrow | trapper | grey braid', '~ npc Ilse Marrow | trust: +1', '~ npc Ilse Marrow | goal: hunt']);
    await s.say(['~ npc Oren | goal: rest']);
    await drop(s, at);
    await s.setDay(2);
    await s.say(['~ npc Oren | trust: +1 | why: He kept the gate shut']);
    assert.equal(people(s).npcs['npc_ilse-marrow'], undefined);
    assert.equal(people(s).bonds.npcs['npc_ilse-marrow'], undefined);
    assert.ok(!people(s).order.includes('npc_ilse-marrow'));
    assert.equal(people(s).npcs.npc_oren.goal, 'rest');
    assert.deepEqual(problems(s), []);
    same(s, 'rebuild == live');
    sameReload(s, 'reload == live');
});

test('the reply count after the delete passes over the missing person alone: everyone else\'s count stands, with no Problem', async () => {
    for (const namedLater of [false, true]) {
        const s = await suite({ lines: true });
        const at = await s.say([...MADE.meet, `~ npc ${MADE.name} | mood: angry`, '~ npc Oren | mood: angry']);
        await s.setDay(3);
        await s.say(['~ npc Oren | goal: rest']);
        await s.setDay(5);
        if (namedLater) await s.say([`~ npc ${MADE.name} | goal: hunt`]);
        else await s.say(['~ npc Oren | goal: sleep']);
        await drop(s, at);
        assert.deepEqual(problems(s), [], 'no block is skipped');
        assert.equal(people(s).bonds.npcs.npc_oren.day, 5, 'Oren\'s day rolled');
        assert.equal(people(s).npcs[MADE.id]?.goal, namedLater ? 'hunt' : undefined);
        same(s, 'rebuild == live');
        sameReload(s, 'reload == live');
    }
});

test('two deletes: the meeting, then the reply that remade them; the next one remakes them', async () => {
    const { s, at } = await story(MADE);
    await drop(s, at);
    await drop(s, at);
    assert.deepEqual(problems(s), []);
    assert.equal(people(s).npcs[MADE.id].name, MADE.name);
    assert.deepEqual(people(s).npcs[MADE.id].memories, ['you carried her pelts', 'She saw the fire']);
    same(s, 'rebuild == live');
    sameReload(s, 'reload == live');
});

test('an old chat that made the person again after the delete keeps what it showed: the later whole record stands, listed once', async () => {
    const s = await suite({ lines: true });
    const at = await s.say(MADE.meet);
    await s.say([`~ npc ${MADE.name} | goal: bring the convoy home`]);
    await drop(s, at);
    // As it was before this rule: the later reply is skipped, and the story names them anew.
    const head = s.host.store.headIndex();
    const kept = s.host.ctx.chat[head].extra.storySuite;
    s.host.ctx.chat[head].extra.storySuite = { ...kept, ops: kept.ops.filter(op => op.path === '/meta/rev'), spans: [{ n: kept.ops.filter(op => op.path === '/meta/rev').length, story: false }], receipts: [] };
    s.host.store.rebuild();
    assert.equal(people(s).npcs[MADE.id], undefined, 'the old state: nobody');
    await s.say([`+ npc ${MADE.name} | hunter | scarred`, `~ npc ${MADE.name} | trust: +3 | impact: major`]);
    const shown = structuredClone(people(s));
    s.host.ctx.chat[head].extra.storySuite = kept;
    s.host.store.rebuild();
    assert.deepEqual(problems(s), [], 'the later whole write is not skipped');
    assert.deepEqual(people(s).order, shown.order);
    assert.deepEqual(people(s).npcs, shown.npcs);
    assert.deepEqual(people(s).bonds.npcs, shown.bonds.npcs);
    sameReload(s, 'reload == live');
});

test('blocks that fit are replayed as stored: with and without holders a chat with no delete is byte for byte the same', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Ilse Marrow | trapper | grey braid', '~ npc Oren | trust: +1']);
    await s.say(['~ npc Ilse Marrow | goal: hunt | mood: tired | aka: the Pelt', '~ memory Oren | He saw the fire']);
    await s.swipe(['~ npc Ilse Marrow | trust: +1 | why: you paid her debt']);
    await s.setDay(2);
    await s.say(['+ npc Oren Vey | smith | tall', '~ npc Ilse Marrow | goal: sail | why: the boat was ready']);
    assert.equal(JSON.stringify(reloaded(s).head().domains), JSON.stringify(reloaded(s, { plain: true }).head().domains));
    sameReload(s, 'reload == live');
    same(s, 'rebuild == live');
});

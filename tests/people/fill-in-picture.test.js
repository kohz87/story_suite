// The fill-in of a new person a lore figure's picture belongs to: the picture waits until the fill-in is written, so the one model call is not thrown
// away because the dossier changed under it (and asked again); the picture still comes with the same reply. A fill-in that fails lets it through too.
// On the synthetic host with the real adapter; the picture's file check is slow, so the picture would land while the model answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runHostScenario } from './helpers/host-scenario.js';

const PEOPLE = new URL('../../modules/people/', import.meta.url).href;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// A host that keeps the people slice and answers with the world's lore figures.
const prelude = async () => {
    const { peopleView } = await import('__PEOPLE__view.js');
    const { hashJson } = await import('__PEOPLE__adapter/hash.js');
    const sid = i => `sid-${i}`;
    const chat = () => mockState.context.chat;
    const sdk = {
        registered: [], handlers: {}, figures: [], slice: null, peopleView,
        registerModule(def) { sdk.registered.push(def); },
        on(name, fn) { const was = sdk.handlers[name]; sdk.handlers[name] = async (...args) => { await was?.(...args); return fn(...args); }; return () => {}; },
        timeline: {
            head: async () => { let i = chat().length - 1; while (i >= 0 && chat()[i].is_user) i -= 1; return { ok: true, source: i < 0 ? null : { sid: sid(i), swipeKey: '0' } }; },
            history: async () => ({ ok: true, messages: chat().map((_message, i) => ({ sid: sid(i), swipeKey: '0' })) }),
        },
        view: () => ({ state: { domains: sdk.slice ? { people: sdk.slice } : {} } }),
        command: async (type, payload) => {
            if (type === 'people.write') sdk.slice = JSON.parse(JSON.stringify({ ...payload.view, ...(payload.scan ? { scan: [payload.scan.lastSid, payload.scan.swipeKey, payload.scan.since] } : {}) }));
            return { ok: true, receipt: { summary: '' } };
        },
        query: name => {
            if (name === 'people.hash') { if (!sdk.slice) return null; const { scan, bonds, ...rest } = sdk.slice; return hashJson(rest); }
            return { 'director.cast': [], 'npc.castMade': {}, 'packs.list': [{ id: 'vale', name: 'Vale', version: '1.0.0' }], 'packs.figures': sdk.figures, 'scene.present': [] }[name] ?? null;
        },
        settings: () => ({}),
    };
    mockState.sdk = sdk;
    globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(sdk), sdk };
};

const scenario = async () => {
    const api = globalThis.NPCStateDelta;
    await waitFor(() => mockState.sdk.registered.length === 1);
    const sdk = mockState.sdk;
    const names = __NAMES__;
    const calls = [];
    let release = null;
    const gate = new Promise(done => { release = done; });
    mockState.quietResponder = async args => {
        if (!/backfill scanner/i.test(String(args?.systemPrompt || ''))) return '{"npcs":[]}';
        const prompt = String(args?.prompt || '');
        const keys = [...prompt.matchAll(/\(answer key "([^"]+)"\): (.+)/g)];
        const row = name => ({ npcs: [{ name, present: true, role: 'ferry hand', background: `${name} grew up by the river.`, personality: 'Wry.', relationshipImpact: 'none' }] });
        calls.push(keys.length || 1);
        await gate;
        if (__FAILS__) throw new Error('no answer');
        return JSON.stringify(keys.length ? Object.fromEntries(keys.map(key => [key[1], row(key[2].trim())])) : row(/^Requested NPC: (.+)$/m.exec(prompt)?.[1]));
    };
    const plain = globalThis.fetch;
    let checked = 0;
    globalThis.fetch = async (url, options = {}) => {
        if (url !== '/api/files/verify') return plain(url, options);
        await sleep(250);
        checked += 1;
        return { ok: true, status: 200, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, mockState.files.has(path)])) };
    };
    const emit = (type, at) => Promise.all((mockState.listeners.get(type) || []).map(fn => fn(at)));
    const reply = async (text, stubs = []) => {
        const { chat } = mockState.context;
        chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'And then?' });
        await emit('message_sent', chat.length - 1);
        chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: text, swipe_id: 0, swipes: [text] });
        const id = chat.length - 1;
        if (stubs.length) {
            const state = api.getState();
            const made = stubs.map(name => ({ id: `npc_${name.toLowerCase().replace(/ /g, '_')}`, name, aliases: [], present: true, role: 'traveller', lifeState: 'alive' }));
            sdk.slice = JSON.parse(JSON.stringify(sdk.peopleView({ ...state, npcs: [...state.npcs, ...made] })));
            for (const { id: person } of made) sdk.slice.npcs[person].createdAt = id + 1;   // (a `+ npc` line's stamp: the reply's place)
        }
        const heard = emit('message_received', id);
        await sdk.handlers.turn?.({ type: 'normal' });
        await sdk.handlers.head?.();
        await heard;
        await emit('character_message_rendered', id);
    };
    sdk.figures = names.map((name, i) => ({ pack: 'vale', title: name, file: `f${i}.png`, names: [name], url: '__PNG__' }));
    await reply('Quiet.');
    await sleep(100);
    await reply(`${names.join(' and ')} share the fire.`, names);
    await waitFor(() => calls.length > 0);
    await sleep(600);   // long enough for a picture that does not wait
    const shape = () => api.getState().npcs.map(npc => [npc.name, Boolean(npc.background), Boolean(npc.portrait?.path)]);
    const during = shape();
    if (__HANGS__) { await reply('The fire burns low.'); await sleep(50); }   // the fill-in is still not answered
    else release();
    await waitFor(() => shape().every(([, , picture]) => picture));
    await sleep(100);
    console.log('RESULT ' + JSON.stringify({ calls, during, after: shape() }));
};

function run(names, { fails = false, hangs = false } = {}) {
    const fill = (fn, pairs) => ({ toString: () => pairs.reduce((text, [from, to]) => text.replaceAll(from, () => to), fn.toString()) });
    const out = runHostScenario('fill-in-picture', fill(prelude, [['__PEOPLE__', PEOPLE]]), fill(scenario, [['__NAMES__', JSON.stringify(names)], ['__FAILS__', String(fails)], ['__HANGS__', String(hangs)], ['__PNG__', PNG]]));
    return JSON.parse(out.split('\n').find(line => line.startsWith('RESULT ')).slice(7));
}

test('a new person who answers to a lore figure is filled in with one call, and has the picture before the next reply', () => {
    assert.deepEqual(run(['Wren Tallow']), { calls: [1], during: [['Wren Tallow', false, false]], after: [['Wren Tallow', true, true]] });
});

test('two of them are filled in with the one call for both', () => {
    assert.deepEqual(run(['Wren Tallow', 'Pim Ashby']), { calls: [2], during: [['Wren Tallow', false, false], ['Pim Ashby', false, false]], after: [['Wren Tallow', true, true], ['Pim Ashby', true, true]] });
});

test('a fill-in that fails does not keep the picture away', () => {
    assert.deepEqual(run(['Wren Tallow'], { fails: true }).after, [['Wren Tallow', false, true]]);
});

test('a fill-in that never gets its answer keeps the picture away for one reply at most', () => {
    assert.deepEqual(run(['Wren Tallow'], { hangs: true }).after, [['Wren Tallow', false, true]]);
});

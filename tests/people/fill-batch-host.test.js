// The batched fill-in through Delta's real handlers on the synthetic host (made-up names): one call for the new people of a reply, each person merged
// and journaled as a single call's answer is, and the single call for whoever the answer does not serve.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';

/* global ZERO, MODE */
const SCENE = async ({ reply, settings, mockState }) => {
    const { names, skip = [], bad = false, each = false } = MODE;
    const api = () => globalThis.NPCStateDelta;
    const st = () => api().getState();
    const mk = n => ({ name: n, present: true, role: 'adventurer', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO });
    const row = name => ({ npcs: [{ name, present: true, role: 'ferry hand', overallAppearance: 'Tall and thin, ' + name + ' has grey eyes.', appearance: 'a grey coat', personality: 'Wry.', personalityState: 'refine', memories: [name + ' swore an oath at the gate.'], relationshipImpact: 'none', relationshipDelta: ZERO }] });
    settings.narrationCaptureCatchUp = 0;
    if (MODE.maxOut) settings.scannerMaxOutputTokens = MODE.maxOut;
    const warnings = [];
    globalThis.toastr = { warning: text => warnings.push(String(text)), info() {}, error() {}, success() {} };
    await reply(names.join(' and ') + ' arrive.', { npcs: names.map(mk) });
    await reply('Quiet.', { npcs: [] });
    const seen = [];
    const inner = mockState.quietResponder;
    mockState.quietResponder = async args => {
        const system = String(args?.systemPrompt || '');
        if (!/backfill scanner/i.test(system)) return inner(args);
        const prompt = String(args.prompt);
        const keys = [...prompt.matchAll(/\(answer key "([^"]+)"\): (.+)/g)];
        const name = /^Requested NPC: (.+)$/m.exec(prompt)?.[1];
        seen.push({ kind: keys.length ? 'batch' : 'single', keys: keys.map(match => match[2]), name, retry: /CRITICAL COMPACT JSON RETRY/.test(prompt), quote: /quote the few words of the story/.test(prompt), fromBatch: /Answer keys:/.test(prompt) });
        if (keys.length) return bad ? 'not json' : JSON.stringify(Object.fromEntries(keys.filter(match => !skip.includes(match[2])).map(match => [match[1], row(match[2])])));
        return JSON.stringify(row(name));
    };
    const stubs = names.map(name => ({ id: st().npcs.find(n => n.name === name).id, name }));
    const at = mockState.context.chat.findIndex(message => !message.is_user && String(message.mes).startsWith(names.join(' and ')));   // the reply that made the people
    if (each) {
        for (const stub of stubs) { api().queueFills([stub], at); await reply('Quiet again.', { npcs: [] }); }
    } else {
        api().queueFills(stubs, at);
        await reply('Quiet again.', { npcs: [] });
    }
    const pick = name => { const npc = st().npcs.find(n => n.name === name); return { role: npc.role, overallAppearance: npc.overallAppearance, appearance: npc.appearance, personality: npc.personality, memories: npc.memories }; };
    const fills = Object.assign({}, ...(st().captureJournal || []).map(entry => entry.fills || {}));
    const byName = Object.fromEntries(stubs.map(stub => [stub.name, fills[stub.id] || null]));
    return { seen, warnings, pending: st().pendingBackfills.length, people: Object.fromEntries(names.map(name => [name, pick(name)])), fills: byName, tried: (st().pendingBackfills || []).map(item => item.batchTried === true) };
};
const run = (name, mode) => runCalls(name, true, new Function('return ' + SCENE.toString().replace(/\bMODE\b/g, `(${JSON.stringify(mode)})`))());
const NAMES = ['Ferrin', 'Ilsa', 'Mott', 'Sabeth'];

test('two people of one reply: one batch call (prompt keys in queue order); each merge and journal fill equals the single call\'s for the same answer', () => {
    const batch = run('batch-2', { names: NAMES.slice(0, 2) });
    assert.deepEqual(batch.seen.map(call => call.kind), ['batch']);
    assert.deepEqual(batch.seen[0].keys, ['Ferrin', 'Ilsa']);
    assert.ok(batch.seen[0].quote);
    assert.equal(batch.pending, 0);
    assert.deepEqual(batch.warnings, []);
    const single = run('single-2', { names: NAMES.slice(0, 2), each: true });
    assert.deepEqual(single.seen.map(call => call.kind), ['single', 'single']);
    assert.deepEqual(batch.people, single.people, 'the same dossiers');
    assert.match(batch.people.Ferrin.overallAppearance, /grey eyes/);
    assert.ok(Object.values(batch.fills).every(fill => /grey eyes/.test(fill?.npcs?.[0]?.overallAppearance)), 'each person has a journal fill: ' + JSON.stringify(batch.fills));
    assert.deepEqual(batch.fills, single.fills, 'the journal holds what a single call\'s answer would');
    assert.deepEqual(batch.fills.Ilsa.npcs.map(item => item.name), ['Ilsa'], 'only their own answer, not the batch object');
});

test('three people: one call; four people: three in one call, the fourth by their own call', () => {
    const three = run('batch-3', { names: NAMES.slice(0, 3) });
    assert.deepEqual(three.seen.map(call => call.kind), ['batch']);
    assert.deepEqual(three.seen[0].keys, NAMES.slice(0, 3));
    assert.equal(three.pending, 0);
    const four = run('batch-4', { names: NAMES });
    assert.deepEqual(four.seen.map(call => call.kind).sort(), ['batch', 'single']);
    assert.deepEqual(four.seen.find(call => call.kind === 'batch').keys, NAMES.slice(0, 3));
    assert.equal(four.seen.find(call => call.kind === 'single').name, 'Sabeth');
    assert.equal(four.pending, 0);
    assert.ok(NAMES.every(name => /grey eyes/.test(four.people[name].overallAppearance)));
});

test('one person: today\'s single call, with no batch wording', () => {
    const one = run('batch-1', { names: ['Ferrin'] });
    assert.deepEqual(one.seen.map(call => [call.kind, call.name, call.fromBatch]), [['single', 'Ferrin', false]]);
});

test('a person the answer misses takes the single call and the others land; no note, nothing counted against them', () => {
    const r = run('batch-miss', { names: NAMES.slice(0, 3), skip: ['Ilsa'] });
    assert.deepEqual(r.seen.map(call => call.kind), ['batch', 'single']);
    assert.equal(r.seen[1].name, 'Ilsa');
    assert.deepEqual(r.warnings, []);
    assert.equal(r.pending, 0);
    assert.ok(NAMES.slice(0, 3).every(name => /grey eyes/.test(r.people[name].overallAppearance)));
});

test('an answer that is not JSON (and its compact retry): everyone takes their own call', () => {
    const r = run('batch-bad', { names: NAMES.slice(0, 2), bad: true });
    assert.deepEqual(r.seen.map(call => call.kind + (call.retry ? ':retry' : '')), ['batch', 'batch:retry', 'single', 'single']);
    assert.deepEqual(r.warnings, []);
    assert.equal(r.pending, 0);
    assert.ok(NAMES.slice(0, 2).every(name => /grey eyes/.test(r.people[name].overallAppearance)));
});

test('a scanner maximum output of two people\'s worth: three people are asked as two and one', () => {
    const r = run('batch-cap', { names: NAMES.slice(0, 3), maxOut: 6400 });
    assert.deepEqual(r.seen.map(call => call.kind).sort(), ['batch', 'single']);
    assert.deepEqual(r.seen.find(call => call.kind === 'batch').keys, NAMES.slice(0, 2));
    const none = run('batch-cap-1', { names: NAMES.slice(0, 2), maxOut: 3200 });
    assert.deepEqual(none.seen.map(call => call.kind), ['single', 'single']);
});

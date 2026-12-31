// The batched Refresh through the real handlers on the synthetic host, with a fake model: one call for the people of one reply, each merged and replayed as their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';

/* global ZERO, MODE */
const SCENE = async ({ reply, settings, mockState }) => {
    const { names, people = 3, skip = [], bad = false, flat = false, down = false, maxOut = 0, replay = false, moved = '' } = MODE;
    settings.narrationCaptureCatchUp = 2;
    settings.narrationCaptureCatchUpPeople = people;
    settings.fillEmptyProfileLater = false;
    if (maxOut) settings.scannerMaxOutputTokens = maxOut;
    mockState.sdk.query = name => (name === 'scene.present' ? names : null);
    const api = () => globalThis.NPCStateDelta;
    const find = name => api().getState().npcs.find(npc => npc.name === name);
    const inner = mockState.quietResponder;
    const seen = [];
    const row = name => ({ npcs: [{ id: find(name).id, name, goal: name + ' wants the bridge mended' }] });
    mockState.quietResponder = async args => {
        if (!/reconciliation scanner/i.test(String(args?.systemPrompt || ''))) return inner(args);
        const prompt = String(args.prompt);
        const keys = [...prompt.matchAll(/^Target NPC \d \(answer key "([^"]+)"\): (\S+)/gm)];
        const name = /^Target NPC: (\S+)/m.exec(prompt)?.[1];
        seen.push(keys.length ? 'batch:' + keys.map(match => match[2]).sort().join('+') : 'single:' + name);
        if (down) throw new Error('the model is down');
        if (moved && keys.length) {
            const state = api().getState();
            state.npcs.find(npc => npc.name === moved).status = 'soaked';
            await api().replay.install(state);
        }
        if (keys.length && flat) return JSON.stringify({ npcs: keys.flatMap(match => row(match[2]).npcs) });
        if (keys.length) return bad ? 'not json' : JSON.stringify(Object.fromEntries(keys.filter(match => !skip.includes(match[2])).map(match => [match[1], row(match[2])])));
        return JSON.stringify(row(name));
    };
    const mk = name => ({ name, present: true, role: 'ferry hand', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO });
    await reply(names.join(' and ') + ' arrive.', { npcs: names.map(mk) });
    for (let n = 0; n < 3 && !seen.length; n += 1) await reply(names.join(' and ') + ' wait by the bridge.\n\n<Changes>\n~ npc ' + names[0] + ' | mood: calm\n</Changes>', null);
    const out = { seen: [...seen], goals: Object.fromEntries(names.map(name => [name, find(name).goal || ''])) };
    out.kept = (api().getState().captureJournal || []).flatMap(entry => Object.values(entry.refreshes || {}).map(answer => answer.npcs.map(npc => npc.name).join('+'))).sort();
    if (replay) {
        const copy = api().replay.empty();
        const chat = mockState.context.chat;
        const key = api().uiStatus().chatKey;
        for (let at = 0; at < chat.length; at += 1) if (!chat[at].is_user) await api().replay.reply(copy, at, { toast() {}, write() {} }, key);
        out.replay = { calls: seen.length - out.seen.length, goals: Object.fromEntries(names.map(name => [name, copy.npcs.find(npc => npc.name === name)?.goal || ''])) };
    }
    return out;
};
const run = (name, mode) => runCalls(name, true, new Function('return ' + SCENE.toString().replace(/\bMODE\b/g, `(${JSON.stringify(mode)})`))());
const NAMES = ['Ferrin', 'Ilsa', 'Mott'];
const wants = names => Object.fromEntries(names.map(name => [name, name + ' wants the bridge mended']));

test('three people due: one call, each gets their own answer, kept under their own name; a replay repeats it with no call', () => {
    const r = run('refresh-batch-3', { names: NAMES, replay: true });
    assert.deepEqual(r.seen, ['batch:Ferrin+Ilsa+Mott']);
    assert.deepEqual(r.goals, wants(NAMES));
    assert.deepEqual(r.kept, NAMES);
    assert.deepEqual(r.replay, { calls: 0, goals: r.goals });
});

test('one person due: the single call, as before', () => {
    assert.deepEqual(run('refresh-batch-1', { names: ['Ferrin'] }).seen, ['single:Ferrin']);
});

test('someone the answer misses takes their own call; an unreadable answer sends everyone to theirs', () => {
    const miss = run('refresh-batch-miss', { names: NAMES, skip: ['Ilsa'] });
    assert.deepEqual(miss.seen, ['batch:Ferrin+Ilsa+Mott', 'single:Ilsa']);
    assert.deepEqual(miss.goals, wants(NAMES));
    const bad = run('refresh-batch-bad', { names: NAMES.slice(0, 2), bad: true });
    assert.deepEqual(bad.seen.slice(0, 2), ['batch:Ferrin+Ilsa', 'batch:Ferrin+Ilsa'], 'the call and its compact retry');
    assert.deepEqual(bad.seen.slice(2).sort(), ['single:Ferrin', 'single:Ilsa']);
    assert.deepEqual(bad.goals, wants(NAMES.slice(0, 2)));
});

test('an answer with no keys is told apart by the exact ids: no second call', () => {
    const r = run('refresh-batch-flat', { names: NAMES, flat: true });
    assert.deepEqual(r.seen, ['batch:Ferrin+Ilsa+Mott']);
    assert.deepEqual([r.goals, r.kept], [wants(NAMES), NAMES]);
});

test('a call that fails is not repeated for each person; a maximum output with no room for all keeps the single calls', () => {
    const down = run('refresh-batch-down', { names: NAMES.slice(0, 2), down: true });
    assert.deepEqual(down.seen, ['batch:Ferrin+Ilsa']);
    assert.deepEqual(run('refresh-batch-cap', { names: NAMES.slice(0, 2), maxOut: 3200 }).seen.sort(), ['single:Ferrin', 'single:Ilsa']);
});

test('someone whose record changed during the call is asked again alone; the others keep their answer', () => {
    const r = run('refresh-batch-moved', { names: NAMES, moved: 'Mott' });
    assert.equal(r.seen[0], 'batch:Ferrin+Ilsa+Mott');
    assert.ok(!r.seen.includes('single:Ferrin') || r.seen.length === 4, JSON.stringify(r.seen));
    assert.deepEqual(r.goals, wants(NAMES));
});

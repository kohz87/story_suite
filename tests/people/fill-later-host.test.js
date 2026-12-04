// The later fill through the real handlers on the synthetic host, with a fake model: when it runs, what its one Refresh may write, and a replay of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';

/* global ZERO, MODE */
const SCENE = async ({ reply, settings, mockState }) => {
    const { rolling = 20, off = false, given = {}, lock = [], fail = false, scans = false, replay = false } = MODE;
    settings.narrationCaptureCatchUp = rolling;
    if (off) settings.fillEmptyProfileLater = false;
    if (scans) settings.narrationCapture = false;
    let here = [];
    mockState.sdk.query = name => (name === 'scene.present' ? here : null);
    const inner = mockState.quietResponder;
    const prompts = [];
    const answer = {
        npcs: [{ name: 'Yunyun', background: 'Raised on the salt flats.', backgroundState: 'update', backgroundReason: 'stated', personality: 'Bright, teasing, never still.', personalityState: 'refine', personalityReason: 'shown twice', mood: 'furious', goal: 'leave town', status: 'wounded', role: 'queen', speech: 'Loud.', memories: ['Yunyun swore an oath at the gate.'] }],
        profileUpdates: [{ name: 'Yunyun', speech: 'Loud.', mannerisms: ['taps a coin'], mannerismState: 'refine', evidence: { background: ['grew up on the salt flats'], personality: ['teases everyone and never sits still'], speech: ['teases everyone'], mannerisms: ['teases everyone'] } }],
    };
    let meeting = null;   // (a replay of a scan reply reads it again: the scanner answers as it did)
    mockState.quietResponder = async args => {
        if (!/reconciliation scanner/i.test(String(args?.systemPrompt || ''))) return inner(args);
        prompts.push(String(args.prompt));
        if (fail) throw new Error('the model is down');
        return JSON.stringify(answer);
    };
    const api = () => globalThis.NPCStateDelta;
    const yun = () => api().getState().npcs.find(npc => npc.name === 'Yunyun');
    here = ['Yunyun'];
    meeting = { npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO }] };
    await reply('Yunyun, who grew up on the salt flats, teases everyone and never sits still.', { npcs: [{ name: 'Yunyun', present: true, role: 'adventurer', identityKind: 'proper_name', dossierSignal: 'persistent', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: ZERO }] });
    const written = { ...given, ...(lock.length ? { manualProfileFields: lock } : {}) };
    if (Object.keys(written).length) {   // (getState is a copy: the record is written back)
        const state = api().getState();
        Object.assign(state.npcs.find(item => item.name === 'Yunyun'), written);
        await api().replay.install(state);
    }
    const start = { background: yun().background, personality: yun().personality };
    const counts = [];
    let before = null;
    // A reload the hosted way: only the people slice's keys come back, into a state with no journal (hydratePeople).
    const reload = async () => {
        const { peopleState, peopleView } = await import(MODE.view);
        const keys = JSON.parse(JSON.stringify(peopleState(peopleView(api().getState()))));
        const blank = api().replay.empty();
        delete blank.captureJournal;
        await api().replay.install(blank);
        if (api().getState().npcs.length || api().getState().captureJournal?.length) throw new Error('the reload kept the old state');
        if (!api().hydratePeople(keys)) throw new Error('hydratePeople refused');
    };
    for (let at = 0; at < 8; at += 1) {
        if (MODE.reload && at % MODE.reload === 0) await reload();
        if (at === 2) before = structuredClone(yun());
        await reply('Yunyun, who grew up on the salt flats, teases everyone and never sits still.\n\n<Changes>\n~ npc Yunyun | mood: bright\n</Changes>', scans ? { npcs: [{ name: 'Yunyun', present: true, relationshipImpact: 'none', relationshipDelta: ZERO }] } : null);
        counts.push(prompts.length);
    }
    const npc = yun();
    const skip = new Set(['background', 'personality', 'personalityDevelopment', 'profileEvidence', 'fieldChanges', 'fieldChangeDays', 'fieldChangeMessages', 'updatedAt', 'seenCount', 'lastSeenTurn']);
    const others = before ? Object.keys({ ...before, ...npc }).filter(key => !skip.has(key) && JSON.stringify(before[key]) !== JSON.stringify(npc[key])) : [];
    const marks = () => api().getState().refreshMarks?.[yun().id];
    const asked = marks()?.asked || [];
    const traces = (api().diagnosticsRecords?.({ limit: 40 }) || []).map(row => row.type).filter(type => /^(later fill|auto refresh)/.test(type));
    // The marks are bookkeeping: no model request and no narrator text ever holds them.
    const leaked = [mockState.rawCalls, api().injectionPreview()].some(sent => /refreshMarks|"(asked|took|seen|since)\\?":\[?\d?/.test(JSON.stringify(sent)));
    const marked = Boolean(marks());
    const out = { leaked, marked, injected: JSON.stringify(api().injectionPreview()).includes('Yunyun'), counts, asked, traces, start, kinds: kinds(), background: npc.background, personality: npc.personality, others, marks: (api().getState().captureJournal || []).filter(entry => Object.keys(entry.roll?.fill || {}).length).length, prompt: prompts[0] || '' };
    if (MODE.death) {   // (the reader marks them dead: the cache is read at once, before any further reply)
        const { id } = yun();
        const done = await api().updateLifeState(id, 'deceased', { chatKey: api().uiStatus().chatKey });
        out.death = [done, Boolean(api().getState().refreshMarks?.[id])];
    }
    if (replay) {
        const copy = api().replay.empty();
        const made = prompts.length;
        const chat = mockState.context.chat;
        const key = api().uiStatus().chatKey;
        for (let at = 0; at < chat.length; at += 1) if (!chat[at].is_user && (globalThis.SCAN_RESULT = scans ? meeting : null, true)) await api().replay.reply(copy, at, { toast() {}, write() {} }, key);
        const replayed = copy.npcs.find(item => item.name === 'Yunyun') || {};
        out.replay = { calls: prompts.length - made, background: replayed.background, personality: replayed.personality, mood: replayed.mood, speech: replayed.speech, liveMood: npc.mood, liveSpeech: npc.speech };
    }
    return out;
};
const VIEW = new URL('../../modules/people/view.js', import.meta.url).href;
const run = (name, mode = {}) => runCalls(name, true, new Function('return ' + SCENE.toString().replace(/\bMODE\b/g, `(${JSON.stringify({ view: VIEW, ...mode })})`))());

test('an empty background and personality are filled by one Refresh after 3 replies, once, and nothing else changes; a replay repeats it with no call', () => {
    const r = run('fill-later-plain', { replay: true });
    assert.deepEqual(r.start, { background: '', personality: '' });
    assert.deepEqual(r.counts, [0, 0, 1, 1, 1, 1, 1, 1], 'the 3rd reply after the meeting, and never again');
    assert.equal(r.background, 'Raised on the salt flats.');
    assert.equal(r.personality, 'Bright, teasing, never still.');
    assert.deepEqual(r.others, [], 'the answer\'s mood, goal, status, role, speech, mannerisms and memory are dropped');
    assert.match(r.prompt, /TARGETED REFRESH FROM CHAT/);
    assert.match(r.prompt, /FILL BACKGROUND/);
    assert.deepEqual(r.replay, { calls: 0, background: r.background, personality: r.personality, mood: r.replay.liveMood, speech: r.replay.liveSpeech, liveMood: r.replay.liveMood, liveSpeech: r.replay.liveSpeech });
});

test('with background scans (one-pass off) it still runs, and a replay repeats it', () => {
    const r = run('fill-later-scans', { scans: true, replay: true });
    assert.deepEqual([r.marked, r.injected, r.leaked], [true, true, false], 'scans, the Refresh and the narrator text leave the marks out');
    assert.equal(r.counts.at(-1), 1);
    assert.equal(r.background, 'Raised on the salt flats.');
    assert.deepEqual([r.replay.calls, r.replay.background, r.replay.personality], [0, r.background, r.personality]);
});

test('beside the rolling Refresh (every 8) the fill is the one narrow Refresh before anyone\'s full one', () => {
    const r = run('fill-later-rolling', { rolling: 8 });
    assert.deepEqual([r.counts[1], r.counts[2], r.counts[5], r.marks], [0, 1, 1, 1]);
    assert.deepEqual(r.others, [], 'still only the two fields');
});

test('a person with both fields written is not asked about', () => {
    const r = run('fill-later-text', { given: { background: 'A miller\'s child.', personality: 'Quiet.' } });
    assert.deepEqual(r.start, { background: 'A miller\'s child.', personality: 'Quiet.' }, 'the rig: both written at the meeting');
    assert.deepEqual([r.counts.at(-1), r.marks, r.background, r.personality], [0, 0, r.start.background, r.start.personality]);
});

test('only the empty one is written: the other keeps its text', () => {
    const r = run('fill-later-half', { given: { personality: 'Quiet.' } });
    assert.equal(r.counts.at(-1), 1);
    assert.deepEqual([r.background, r.personality], ['Raised on the salt flats.', 'Quiet.']);
});

test('a reader lock keeps its field empty, and with both locked nothing is asked', () => {
    const one = run('fill-later-lock-one', { lock: ['background'] });
    assert.deepEqual([one.counts.at(-1), one.background, one.personality], [1, '', 'Bright, teasing, never still.']);
    const both = run('fill-later-lock-both', { lock: ['background', 'personality'] });
    assert.deepEqual([both.counts.at(-1), both.marks], [0, 0]);
});

test('the setting off: no call and no mark', () => {
    const r = run('fill-later-off', { off: true });
    assert.deepEqual([r.counts.at(-1), r.marks, r.background, r.personality], [0, 0, '', '']);
});

test('a call that fails was still asked: it is not asked again, and Diagnostics says it failed', () => {
    const r = run('fill-later-fail', { fail: true });
    assert.deepEqual([r.counts.at(-1), r.marks, r.background], [1, 1, '']);
    assert.deepEqual(r.traces, ['later fill failed: the call ended in an error']);
});

test('marking someone dead takes their counts out of the cache at once, as the store has them', () => {
    const r = run('fill-later-death', { death: true });
    assert.deepEqual([r.marked, r.death], [true, [true, false]]);
});

test('Refresh every at 0: no call and no mark, though the fill is on', () => {
    const r = run('fill-later-zero', { rolling: 0 });
    assert.deepEqual([r.counts.at(-1), r.marks, r.asked, r.background], [0, 0, [], '']);
});

test('a reload after every second reply (hosted: fresh state, then hydratePeople) keeps the fill\'s count and what it asked', () => {
    const r = run('fill-later-reload', { reload: 2 });
    assert.deepEqual(r.counts, [0, 0, 1, 1, 1, 1, 1, 1]);
    assert.equal(r.personality, 'Bright, teasing, never still.');
    // The call fails and the fields stay empty: still asked once, however many reloads follow.
    const failed = run('fill-later-reload-fail', { reload: 2, fail: true });
    assert.deepEqual([failed.counts, failed.asked, failed.background], [[0, 0, 1, 1, 1, 1, 1, 1], ['background', 'personality'], '']);
});

test('a reload after every second reply: the rolling Refresh (every 4) still runs, on the same replies as without reloads', () => {
    const mode = { rolling: 4, off: true, given: { background: 'A miller\'s child.', personality: 'Quiet.' } };
    const steady = run('rolling-steady', mode);
    const reloaded = run('rolling-reload', { ...mode, reload: 2 });
    assert.deepEqual(steady.counts, [0, 0, 1, 1, 1, 1, 2, 2]);
    assert.deepEqual(reloaded.counts, steady.counts);
});

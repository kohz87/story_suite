// The later fill through the real handlers on the synthetic host, with a fake model: when it runs, what its one Refresh may write, and a replay of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCalls } from './onepass-host-run.mjs';

/* global ZERO, MODE */
const SCENE = async ({ reply, settings, mockState }) => {
    const { rolling = 0, off = false, given = {}, lock = [], fail = false, scans = false, replay = false } = MODE;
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
    for (let at = 0; at < 8; at += 1) {
        if (at === 2) before = structuredClone(yun());
        await reply('Yunyun, who grew up on the salt flats, teases everyone and never sits still.\n\n<Changes>\n~ npc Yunyun | mood: bright\n</Changes>', scans ? { npcs: [{ name: 'Yunyun', present: true, relationshipImpact: 'none', relationshipDelta: ZERO }] } : null);
        counts.push(prompts.length);
    }
    const npc = yun();
    const skip = new Set(['background', 'personality', 'personalityDevelopment', 'profileEvidence', 'fieldChanges', 'fieldChangeDays', 'fieldChangeMessages', 'updatedAt', 'seenCount', 'lastSeenTurn']);
    const others = before ? Object.keys({ ...before, ...npc }).filter(key => !skip.has(key) && JSON.stringify(before[key]) !== JSON.stringify(npc[key])) : [];
    const out = { counts, start, kinds: kinds(), background: npc.background, personality: npc.personality, others, marks: (api().getState().captureJournal || []).filter(entry => Object.keys(entry.roll?.fill || {}).length).length, prompt: prompts[0] || '' };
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
const run = (name, mode = {}) => runCalls(name, true, new Function('return ' + SCENE.toString().replace(/\bMODE\b/g, `(${JSON.stringify(mode)})`))());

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

test('a call that fails was still asked: it is not asked again', () => {
    const r = run('fill-later-fail', { fail: true });
    assert.deepEqual([r.counts.at(-1), r.marks, r.background], [1, 1, '']);
});

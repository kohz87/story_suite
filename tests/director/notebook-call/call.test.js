// The made-up secret call (modules/director/notebook-call): never on the reply path, never twice for one reply, stored as an op on that reply, refused when the head moved,
// nothing at all while the switch is off. The model, the store and the notebook part's query and command are stubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCallHook } from '../../../modules/director/notebook-call/hook.js';

const GOOD = 'SECRET: Mara sold her late mother\'s ring to pay a debt and tells everyone it was stolen.\nCLUE: Mara keeps her left hand in her pocket whenever jewellery comes up.\nCLUE: Mara never walks past the pawnbroker\'s window without looking away.';
const reply = (index, extra = {}) => ({ index, swipe: 0, sid: `r${index}`, type: 'normal', mes: `Reply ${index}.`, missing: false, ...extra });

function rig({ on = true, due = [{ person: 'np_1', name: 'Mara' }], answers = [GOOD], store = () => ({ ok: true }), chat = [], texts = null } = {}) {
    const seen = { due: 0, calls: [], commands: [], queries: [] };
    const script = [...answers];
    const tools = {
        settings: () => ({ on }),
        query: (name, args) => {
            seen.queries.push(name);
            if (name === 'director.notebook.due') { seen.due += 1; return due; }
            if (name === 'director.notebook.texts') return texts;
            if (name === 'npc.dossier') return { name: 'Mara', role: 'a dockside broker', background: 'Raised on the quay.', personality: 'Wary.', goal: 'Buy a boat', relationshipSummary: 'Trusts you a little.' };
            return null;
        },
        command: (type, payload, options) => { seen.commands.push({ type, payload, options }); return store(payload); },
        model: {
            chat: () => chat, substitute: text => text,
            callModel: async request => { seen.calls.push(request); const next = script.length ? script.shift() : GOOD; if (next instanceof Error) throw next; return typeof next === 'string' ? { ok: true, text: next } : next; },
        },
    };
    return { seen, tools, hook: createCallHook() };
}
const go = async (r, rep) => { const out = r.hook.afterReply(r.tools, rep); await r.hook.idle(); return out; };

test('a good answer is stored as one background op on the reply it ran after, with its clues', async () => {
    const r = rig();
    assert.equal(await go(r, reply(3)), null);
    assert.equal(r.seen.calls.length, 1);
    assert.deepEqual(r.seen.commands.map(c => [c.type, c.options]), [['director.notebook.made', { background: true }]]);
    const { payload } = r.seen.commands[0];
    assert.equal(payload.sid, 'r3');
    assert.equal(payload.person, 'np_1');
    assert.match(payload.text, /^Mara sold her late mother/);
    assert.equal(payload.clues.length, 2);
    assert.deepEqual(r.hook.stats(), { calls: 1, stored: 1, failed: 0 });
});

test('the request is the background one, with the design\'s limits, and the profile fills its lines', async () => {
    const r = rig({ chat: [{ mes: 'Greeting.' }, { mes: 'A question.', is_user: true }, { mes: 'Earlier story.', is_user: false }, { mes: 'Reply 3.', is_user: false }] });
    await go(r, reply(3, { mes: 'Reply 3.\n<Changes>\n~ npc Mara | x\n</Changes>' }));
    const [call] = r.seen.calls;
    assert.deepEqual([call.role, call.module, call.maxTokens, call.timeoutMs, call.yields], ['background', 'story-director notebook', 1500, 45000, true]);
    assert.match(call.prompt, /^Person: Mara\nWho they are: a dockside broker\. Raised on the quay\.\nPersonality: Wary\.\nWhat they want now: Buy a boat\n/);
    assert.match(call.prompt, /Between them and [^\n]+: Trusts you a little\.\nWhat happened lately:\nEarlier story\.\n\nReply 3\.\n\nWrite one secret for Mara\./);
    assert.equal(call.prompt.includes('~ npc'), false, 'the change block is removed');
});

test('the request lists the other made-up secrets the notebook gives, before the ask; with none it has no such line', async () => {
    const r = rig({ texts: [{ person: 'np_2', text: 'Tib cannot see once the light goes.' }] });
    await go(r, reply(3));
    assert.match(r.seen.calls[0].prompt, /\n\nOther secrets already in this story \(write something of a different kind\): "Tib cannot see once the light goes\."\.\nWrite one secret for Mara\./);
    const none = rig({ texts: [] });
    await go(none, reply(3));
    assert.equal(none.seen.calls[0].prompt.includes('Other secrets'), false);
});

test('never on the reply path: the hook answers at once, before the model has', async () => {
    let release;
    const r = rig({ answers: [new Promise(resolve => { release = () => resolve({ ok: true, text: GOOD }); })] });
    r.tools.model.callModel = request => { r.seen.calls.push(request); return new Promise(resolve => { release = () => resolve({ ok: true, text: GOOD }); }); };
    assert.equal(await r.hook.afterReply(r.tools, reply(2)), null);
    assert.equal(r.seen.commands.length, 0, 'nothing stored while the model is still thinking');
    assert.equal(r.seen.calls.length, 1);
    assert.equal(await r.hook.afterReply(r.tools, reply(3)), null);
    assert.equal(r.seen.calls.length, 1, 'one call at a time: the next reply does not ask beside it');
    release();
    await r.hook.idle();
    assert.equal(r.seen.commands.length, 1);
});

test('a swipe of the same reply never calls again, even after a bad answer', async () => {
    const r = rig({ answers: ['no lines at all'] });
    await go(r, reply(4));
    await go(r, reply(4, { type: 'swipe', swipe: 1, sid: 'r4b' }));
    await go(r, reply(4, { type: 'regenerate', sid: 'r4c' }));
    assert.equal(r.seen.calls.length, 1);
    assert.equal(r.seen.commands.length, 0);
});

test('a bad answer stores nothing; the person rests 10 replies, then is tried once more, and a second failure ends it for the session', async () => {
    const r = rig({ answers: ['SECRET: too short', 'SECRET: also too short'] });
    await go(r, reply(2));
    assert.equal(r.seen.calls.length, 1);
    for (let i = 3; i < 12; i += 1) await go(r, reply(i));   // (nine replies of rest)
    assert.equal(r.seen.calls.length, 1, 'resting');
    await go(r, reply(12));
    assert.equal(r.seen.calls.length, 2, 'asked again after the rest');
    for (let i = 13; i < 60; i += 1) await go(r, reply(i));
    assert.equal(r.seen.calls.length, 2, 'done with them for the session');
    assert.equal(r.seen.commands.length, 0);
    assert.deepEqual(r.hook.stats(), { calls: 2, stored: 0, failed: 2 });
});

test('no connection: a refused, failed or throwing call stores nothing and lets the person rest; no model at all is no call', async () => {
    const down = rig({ answers: [{ ok: false, text: '', error: 'FAILED', message: 'offline' }] });
    await go(down, reply(2));
    assert.deepEqual([down.seen.commands.length, down.hook.stats().failed], [0, 1]);
    const thrown = rig({ answers: [new Error('boom')] });
    await go(thrown, reply(2));
    assert.deepEqual([thrown.seen.commands.length, thrown.hook.stats().failed], [0, 1]);
    const none = rig();
    none.tools.model = null;
    await go(none, reply(2));
    assert.deepEqual([none.seen.due, none.hook.stats()], [0, { calls: 0, stored: 0, failed: 0 }]);
});

test('the store refuses for another reason (not a newer reply): nothing is kept, the person rests, and it counts as a failure', async () => {
    const r = rig({ store: () => ({ ok: false, code: 'REFUSED', message: 'That person has a made-up secret already.' }) });
    await go(r, reply(5));
    assert.equal(r.seen.commands.length, 1);
    assert.deepEqual(r.hook.stats(), { calls: 1, stored: 0, failed: 1 }, 'another refusal is a failure');
    await go(r, reply(6));
    assert.equal(r.seen.calls.length, 1, 'resting');
});

test('a store refused because a newer reply came (STALE): the person rests 10 replies but it is no failure, so two never end them for the session', async () => {
    let n = 0;
    const r = rig({ store: () => (n++ < 3 ? { ok: false, code: 'STALE', message: 'The reply it was made after is no longer the newest.' } : { ok: true }) });
    await go(r, reply(2));
    for (let i = 3; i < 12; i += 1) await go(r, reply(i));
    assert.equal(r.seen.calls.length, 1, 'resting');
    for (let i = 12; i < 32; i += 1) await go(r, reply(i));
    assert.equal(r.seen.calls.length, 3, 'asked after each rest, a third time too');
    assert.deepEqual(r.hook.stats(), { calls: 3, stored: 0, failed: 0 });
    await go(r, reply(32));
    assert.deepEqual(r.hook.stats(), { calls: 4, stored: 1, failed: 0 });
});

test('with the switch off nothing is asked, called or stored', async () => {
    const r = rig({ on: false });
    for (let i = 1; i < 6; i += 1) assert.equal(await go(r, reply(i)), null);
    assert.deepEqual([r.seen.queries, r.seen.calls, r.seen.commands], [[], [], []]);
});

test('only a normal reply, a swipe or a regenerate with its block and a record starts a call', async () => {
    const r = rig();
    for (const [i, extra] of [[1, { type: 'continue' }], [2, { type: 'quiet' }], [3, { type: 'reread' }], [4, { type: 'impersonate' }], [5, { missing: true }], [6, { sid: null }], [0, {}]]) await go(r, reply(i, extra));
    assert.equal(r.seen.due, 0);
    await go(r, reply(7));
    assert.equal(r.seen.calls.length, 1);
});

test('nobody due, or only people already tried, is no call', async () => {
    const none = rig({ due: [] });
    await go(none, reply(2));
    const nothing = rig({ due: null });
    await go(nothing, reply(2));
    assert.deepEqual([none.seen.calls.length, nothing.seen.calls.length], [0, 0]);
});

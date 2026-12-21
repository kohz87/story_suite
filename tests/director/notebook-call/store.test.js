// The made-up secret call on a real testkit host, with a stub notebook part (a domain, `director.notebook.due`, and a `.made` that refuses unless the reply it came for is still
// the head): the secret is an op on the reply the call ran after, so a swipe or a delete takes it away and a rebuild equals live; a head that moved is refused and stored nowhere.
// Switch off, the same script of replies with and without the part leaves the same state and the same prompts, and the model is never asked. One test runs the
// real notebook instead (its `made` and `due`) over people written to the store as NPC State writes them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createFakeModel } from '../../../testkit/model.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { createCallHook } from '../../../modules/director/notebook-call/hook.js';
import { createPart } from '../../../modules/director/notebook-call/index.js';
import { notebookDomain } from '../../../modules/director/notebook/domain.js';
import { seedPeople } from '../../people/helpers/seed-people.js';

const GOOD = 'SECRET: Mara sold her late mother\'s ring to pay a debt and tells everyone it was stolen.\nCLUE: Mara keeps her left hand in her pocket whenever jewellery comes up.';
const block = story => `${story}\n<Changes>\n~ weather clear\n</Changes>`;
const tick = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));

// (the real notebook and this part are in PARTS now: this file keeps its stand-in notebook, so both leave)
const BARE = PARTS.filter(([id]) => id !== 'notebook' && id !== 'notebookCall');
const notebook = {
    domains: { notebook: { initial: () => ({ made: {}, marks: {}, edits: {} }), deferred: true, snapshot: 'when-present', validate: () => [] } },
    queries: { 'director.notebook.due': state => (Object.keys(state?.domains?.notebook?.made ?? {}).length ? [] : [{ person: 'np_1', name: 'Mara' }]) },
    commands: {
        'director.notebook.made': (ctx, payload) => {
            if (ctx.reply?.sid !== payload.sid) return ctx.fail('REFUSED', 'That reply is not the latest.');
            const draft = ctx.draft('notebook');
            for (const name of ['made', 'marks', 'edits']) draft[name] ??= {};
            draft.made[`nb_${payload.person}`] = { person: payload.person, text: payload.text, clues: payload.clues, turn: 0 };
            return { summary: '', narrate: false, data: {} };
        },
    },
};

// The people as the real notebook reads them (the store's people domain and people.list): Mara has nothing of her own; Pia comes from a pack; Dee has a note of
// her own.
const PEOPLE = [
    { id: 'npc_mara', name: 'Mara', aliases: [], present: true, seenCount: 9 },
    { id: 'npc_pia', name: 'Pia', aliases: [], present: true, seenCount: 9, castFrom: { pack: 'harbour' } },
    { id: 'npc_dee', name: 'Dee', aliases: [], present: true, seenCount: 9, secrets: [{ meter: 'trust', at: 20, text: 'She once ran away from the convent school.' }] },
];

async function begin(t, { on, withPart = true, answers = [GOOD], real = false }) {
    const model = createFakeModel(answers, { fallback: GOOD });
    hook = createCallHook();
    let h = null;
    const bridge = {
        settings: () => ({ 'ready.on': on }), substitute: text => text, chat: () => h.ctx.chat,
        query: (name, args) => h.sdk.query(name, args), command: (type, payload, options) => h.sdk.command(type, payload, options),
        callModel: request => h.sdk.callModel(request), canCallModel: () => true,
    };
    const parts = real ? PARTS.map(([id, part]) => [id, id === 'notebookCall' ? createPart(hook) : part]) : withPart ? [['notebook', notebook], ...BARE, ['notebookCall', createPart(hook)]] : [...BARE];
    h = await createHost({ modules: [createModule({ parts, host: bridge })], callModel: model });
    // (the real notebook's command reads the host's own setting; the bridge's is the parts')
    if (real) { await h.settings.set('story-director', 'ready.on', on); await seedPeople(h.sdk, h.store, PEOPLE); }
    t.after(() => h.close());
    return { h, model };
}
const made = h => h.head().domains.notebook?.made ?? {};
let hook = null;
const settle = async () => { await tick(); await hook.idle(); await tick(); };
const plain = text => text.replace(/\b(rc|sw)_[a-z0-9]+/g, '$1_*');   // (receipt and record ids are random)

test('a good answer is stored on the reply it ran after; a swipe and a delete of that reply take it away, a swipe back brings it back, rebuild equals live', async t => {
    const { h, model } = await begin(t, { on: true });
    await h.send('Hello.', block('Mara looks up from the nets.'));
    await settle();
    const at = h.ctx.chat.length - 1;   // (the reply the call ran after)
    assert.equal(model.calls.length, 1, 'one call');
    assert.match(model.calls[0].prompt, /^Person: Mara\n/);
    assert.equal(/<Changes|~ weather|Changes-assist|<!--/.test(model.calls[0].prompt), false, 'no change lines in what the model reads');
    assert.deepEqual(Object.values(made(h)).map(row => row.person), ['np_1']);
    await h.send('Who are you?', block('Mara smiles thinly.'));
    await settle();
    assert.equal(model.calls.length, 1, 'she has her secret: no second call');
    const live = JSON.stringify(h.head());
    h.store.rebuild();
    assert.equal(JSON.stringify(h.head()), live, 'rebuild == live');
    await h.st.deleteMessage(h.ctx.chat.length - 1);
    await h.st.deleteMessage(h.ctx.chat.length - 1);
    assert.equal(Object.keys(made(h)).length, 1, 'later replies come and go; the secret stays with its reply');
    await h.swipe(block('Mara shrugs.'));
    await settle();
    assert.equal(Object.keys(made(h)).length, 0, 'the swipe has no secret');
    assert.equal(model.calls.length, 1, 'and asks no second time');
    await h.st.swipeTo(at, 0);
    assert.equal(Object.keys(made(h)).length, 1, 'swiping back brings it back');
    await h.st.deleteMessage(at);
    assert.equal(Object.keys(made(h)).length, 0, 'a delete takes it away');
});

test('the head moved while the model thought: the store refuses and nothing is kept', async t => {
    const { h, model } = await begin(t, { on: true, answers: [{ text: GOOD, delayMs: 300 }] });
    await h.send('Hello.', block('Mara looks up.'));
    await tick(20);
    await h.send('Go on.', block('Mara waits.'));
    await settle();
    assert.equal(model.calls.length >= 1, true);
    assert.equal(Object.keys(made(h)).length, 0, 'the secret came for a reply that is no longer the head');
});

test('off: the same script (swipe, Continue, a middle delete) leaves the same state and prompts with and without the part, and the model is never asked', async t => {
    const run = async withPart => {
        const { h, model } = await begin(t, { on: false, withPart });
        for (let i = 0; i < 6; i += 1) { await h.send(`Turn ${i}.`, block(`Reply ${i}.`)); await settle(); }
        await h.swipe(block('A swipe.'));
        await settle();
        await h.cont(block('A continuation.'));
        await settle();
        await h.st.deleteMessage(4);
        await h.send('Last.', block('The last reply.'));
        await settle();
        return { state: plain(JSON.stringify(h.head())), prompts: plain(JSON.stringify(h.st.promptLog)), asked: model.calls.length };
    };
    const [bare, added] = [await run(false), await run(true)];
    assert.equal(added.asked, 0);
    assert.equal(bare.asked, 0);
    assert.equal(added.state, bare.state);
    assert.equal(added.prompts, bare.prompts);
});

test('through the real notebook: the call keeps a made-up secret for the one person due; its made refuses a pack person, notes of their own and a reply no longer the newest', async t => {
    const { h, model } = await begin(t, { on: true, real: true });
    await h.send('Hello.', block('Mara looks up from the nets.'));
    await settle();
    assert.equal(model.calls.length, 1);
    assert.match(model.calls[0].prompt, /^Person: Mara\n/, 'Pia and Dee are never due');
    const book = h.head().domains.notebook;
    assert.deepEqual(notebookDomain.validate(book), []);
    const [[id, row], ...more] = Object.entries(book.made);
    assert.equal(more.length, 0);
    assert.match(id, /^nb_[0-9a-f]{8}$/);
    assert.deepEqual([row.person, row.text, row.clues], ['npc_mara', GOOD.split('\n')[0].slice(8), [GOOD.split('\n')[1].slice(6)]]);
    assert.deepEqual(hook.stats(), { calls: 1, stored: 1, failed: 0 });
    // (the call's own payload for someone it never picks: the command refuses them all the same)
    const payload = person => ({ sid: h.store.carrierSid(h.store.headIndex()), person, text: 'She sold the ferry tickets twice and kept the money.', clues: [] });
    const made = (body, sid) => h.sdk.command('director.notebook.made', { ...body, ...(sid ? { sid } : {}) }, { background: true });
    for (const who of ['npc_pia', 'npc_dee']) assert.match((await made(payload(who))).message, /has secrets of their own/, who);
    const first = h.store.carrierSid(h.store.headIndex());
    await h.send('Go on.', block('Mara waits.'));
    await settle();
    const stale = await made(payload('npc_mara'), first);
    assert.deepEqual([stale.code, /no longer the newest/.test(stale.message)], ['STALE', true]);
    assert.equal(model.calls.length, 1, 'Pia and Dee are never due');
    const live = JSON.stringify(h.head());
    h.store.rebuild();
    assert.equal(JSON.stringify(h.head()), live, 'rebuild == live');

    const late = await begin(t, { on: true, real: true, answers: [{ text: GOOD, delayMs: 300 }] });
    await late.h.send('Hello.', block('Mara looks up.'));
    await tick(20);
    await late.h.send('Go on.', block('Mara waits.'));
    await settle();
    assert.equal(late.h.head().domains.notebook, undefined, 'the head moved while the model thought: refused, and the deferred notebook is never written');
    assert.deepEqual(hook.stats(), { calls: 1, stored: 0, failed: 0 }, 'a newer reply is no failure');
});

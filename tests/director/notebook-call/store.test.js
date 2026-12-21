// The made-up secret call on a real testkit host, with a stub notebook part (a domain, `director.notebook.due`, and a `.made` that refuses unless the reply it came for is still
// the head): the secret is an op on the reply the call ran after, so a swipe or a delete takes it away and a rebuild equals live; a head that moved is refused and stored nowhere.
// Switch off, the same script of replies with and without the part leaves the same state and the same prompts, and the model is never asked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createFakeModel } from '../../../testkit/model.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { createCallHook } from '../../../modules/director/notebook-call/hook.js';
import { createPart } from '../../../modules/director/notebook-call/index.js';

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

async function begin(t, { on, withPart = true, answers = [GOOD] }) {
    const model = createFakeModel(answers, { fallback: GOOD });
    hook = createCallHook();
    let h = null;
    const bridge = {
        settings: () => ({ 'ready.on': on }), substitute: text => text, chat: () => h.ctx.chat,
        query: (name, args) => h.sdk.query(name, args), command: (type, payload, options) => h.sdk.command(type, payload, options),
        callModel: request => h.sdk.callModel(request), canCallModel: () => true,
    };
    const parts = withPart ? [['notebook', notebook], ...BARE, ['notebookCall', createPart(hook)]] : [...BARE];
    h = await createHost({ modules: [createModule({ parts, host: bridge })], callModel: model });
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

// Clues on the real host: where their words go (only the narrator's prompt and the reply's own receipt), never the page while the plan is hidden, nor Model
// calls, the Inspector or a page of what was sent; a reply from before clues re-read as it was (its sign); and what finding a clue costs a reply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/ui-fake-dom.js';
import { selectGameStory } from '../../ui/select/game-story.js';
import { buildStoryPage } from '../../ui/game/story/story-page.js';
import { callLog, hideForView } from '../../core/diagnostics-parts/call-log.js';
import { redactSentOf } from '../../core/sent/sent.js';
import { clueWord } from '../../modules/director/notebook/clues.js';
import { SIGNS } from './helpers/signs-suite.js';
import { CLUES, SECRET } from './helpers/notebook-suite.js';
import { clueSuite } from './helpers/clue-suite.js';

const signShown = s => Object.values(SIGNS).find(sign => s.line().includes(sign)) ?? null;
const WORDS = [...Object.values(SIGNS), ...CLUES, SECRET];

test('while the plan is hidden no clue, sign or secret is in the page; Model calls, the Inspector and what was sent show none either; the narrator reads them', async () => {
    const s = await clueSuite();
    await s.make();
    const shown = [];
    for (let i = 0; i < 12; i += 1) {
        await s.say([]);
        const word = WORDS.find(text => s.line().includes(text));
        if (word) shown.push(word);
    }
    assert.ok(shown.some(word => CLUES.includes(word)) && shown.some(word => Object.values(SIGNS).includes(word)), shown.join(' | '));
    const read = (name, args) => s.host.sdk.query(name, args);
    installFakeDom();
    for (const [planShown, expect] of [[false, false], [true, true]]) {
        const page = buildStoryPage(selectGameStory(read, { planShown }), {});
        assert.equal(shown.every(word => page.textContent.includes(word)), expect, `plan ${planShown ? 'shown' : 'hidden'}`);
        if (!planShown) for (const word of WORDS) assert.equal(page.textContent.includes(word), false, word);
    }
    const calls = callLog().filter(call => call.who === 'Story reply');
    assert.ok(calls.length > 0);
    const receipts = s.host.store.receipts().filter(item => ['CLUE', 'SMALL_SIGN'].includes(item.receipt.data?.kind)).map(item => item.receipt);
    assert.ok(receipts.length >= shown.length);
    const sent = redactSentOf(s.host.registry)('story-director', s.tail());
    for (const word of WORDS) {
        assert.equal(calls.some(call => JSON.stringify(call).includes(word)), false, `Model calls: ${word}`);
        assert.equal(receipts.some(receipt => hideForView(receipt.summary).includes(word) || JSON.stringify(receipt.data).includes(word)), false, `Inspector: ${word}`);
        assert.equal(sent.includes(word), false, `sent: ${word}`);
    }
    assert.ok(receipts.every(receipt => hideForView(receipt.summary).startsWith('World this reply: 1 hidden note. Show this in one sentence, in passing,')));
    assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.host.head().domains).filter(([name]) => name !== 'notebook'))).includes(CLUES[0]), false);
});

test('a reply from before clues (its pulse step carries signs: 1) is re-read as it was: the sign, marked in ready.signs, then counted as that secret\'s clue 1', async () => {
    const s = await clueSuite();
    let at = null;
    for (let i = 0; i < 12 && at === null; i += 1) { await s.say([]); if (signShown(s)) at = s.host.store.headIndex(); }
    const [id] = Object.keys(s.book().clues);
    // (the step as an older version stored it)
    const message = s.host.ctx.chat[at];
    const step = message.extra.storySuite.receipts.find(receipt => receipt.type === 'director.pulse');
    const { clues, ...payload } = step.replan.payload;
    assert.equal(clues, 1);
    step.replan.payload = { ...payload, signs: 1 };
    assert.equal((await s.host.turn.reread(at)).ok, true);
    const receipt = s.host.store.receipts().findLast(item => item.receipt.type === 'director.pulse').receipt;
    // (the sign the older step chose: the first of npc.secrets.open's rows, as it did then)
    const sign = Object.values(SIGNS).find(text => receipt.summary.includes(text));
    assert.deepEqual([receipt.data.kind, Boolean(sign), receipt.summary.includes('~ clue')], ['SMALL_SIGN', true, false]);
    const [note] = Object.keys(s.ready().signs);
    assert.deepEqual(s.book().clues ?? {}, {}, `no clue marked: ${id} went with the step it was stored by`);
    assert.ok(s.same());
    const row = s.host.sdk.query('director.notebook.rows', {}).find(item => item.key === note);
    assert.deepEqual(row.clues, [{ text: sign, shown: true }], 'a sign shown before clues ticks clue 1');
    for (let i = 0; i < 10; i += 1) { await s.say([]); assert.notEqual(signShown(s), sign, 'never shown again as a clue'); }
    assert.deepEqual(s.problems(), []);
});

test('cost: finding the clue for a reply, measured', async () => {
    const s = await clueSuite();
    await s.make();
    await s.say([]);
    const head = s.host.head();
    const now = head.domains.ready.now[0];
    const ctx = { read: name => head.domains[name], draft: () => ({}), ifThere: () => {} };
    const query = (name, args) => s.host.sdk.query(name, args);
    const tools = { ctx, query, payload: { clues: 1 }, at: now.at, kind: 'CLUE' };
    for (let i = 0; i < 20; i += 1) clueWord(tools);
    const runs = 200;
    const started = performance.now();
    for (let i = 0; i < runs; i += 1) clueWord(tools);
    const ms = (performance.now() - started) / runs;
    console.log(`clue: ${ms.toFixed(3)} ms a reply`);
    assert.ok(ms < 5, `${ms} ms`);
});

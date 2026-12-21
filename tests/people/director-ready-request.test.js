import test from 'node:test';
import assert from 'node:assert/strict';
import { readySuite, RITE, VEIL, people } from './helpers/ready-suite.js';
import { redactRequest, requestText } from '../../modules/director/ready/wording.js';
import { buildSelectors } from '../../ui/select/build.js';
import { createSbPort } from '../../ui/port/sb-port.js';
import { askHook } from '../../modules/director/ready/ask-hook.js';
import { ASKED, queries } from '../../modules/director/ready/queries.js';
import { redactSentOf } from '../../core/sent/sent.js';

// The request and NPC State's side of it, as the narrator gets them.
const REVEAL = `~ reveal Oren | opened: ${RITE} | quote: "The story goes on"`;
const FORGED = /He forged the last rite/g;
const KEEP = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep them back in this reply.';
const watch = (s, after) => s.adapter.eventWatch(Object.values(s.delta.records), after ? { after: true } : undefined).map(item => item.note);

test('off: every prompt is byte for byte what it was without the part, and nothing is stored', async () => {
    const run = async part => {
        const s = await readySuite({ on: false, part });
        await s.say(['~ npc Oren | trust: +1']);
        await s.swipe([REVEAL.replace('The story goes on', 'Another way')]);
        await s.say([]);
        await s.cont(' On.');
        assert.equal(s.ready(), undefined);
        return { prompts: s.host.st.promptLog.map(entry => [entry.key, entry.value]), watch: [watch(s), watch(s, true)] };
    };
    const [was, now] = [await run(false), await run(true)];
    assert.deepEqual(now, was);
    assert.match(was.prompts.map(entry => entry[1]).join('\n'), /may come out/);
});

test('on: one request with the secret once in the whole prompt; the others are kept back; the watch lists none before and only the asked one after', async () => {
    const s = await readySuite();
    assert.deepEqual(watch(s), [], 'before the reply no pack secret is watched');
    await s.say([]);
    const all = Object.values(s.sent()).join('\n');
    assert.equal(all.match(FORGED).length, 1);
    assert.ok(s.tail().includes(`[Director] In this reply, Oren lets one true thing slip: He forged the last rite of the old prior. It is meant to come out now`));
    assert.ok(s.tail().includes(`~ reveal Oren | opened: ${RITE} | quote: "exact words from this reply".`));
    assert.ok(s.tail().includes(`${KEEP}\nOren (not yet told, paid): The steward paid him`));
    assert.ok(s.tail().includes('Sister Temiwa (not yet told, veil): She left her order by night'), 'an open one nobody asked for is guarded too');
    assert.doesNotMatch(s.tail(), /may come out|story truly earns it/);
    assert.doesNotMatch(s.tail(), /\[Happened\]/);
    assert.deepEqual(watch(s, true), [RITE]);
});

test('no request in this reply: today\'s sentence, and every present person\'s next secret, open or not, with meters or none', async () => {
    const s = await readySuite({ trust: { Oren: 12 } });
    await s.say([REVEAL]);
    await s.say([]);
    assert.equal(s.now().why, 'wait');
    assert.doesNotMatch(s.tail(), /\[Director\]|Keep them back|\(may come out/);
    assert.match(s.tail(), /Keep it back unless the story truly earns it/);
    assert.match(s.tail(), /Oren \(not yet told, paid\)/);
    assert.match(s.tail(), /Sister Temiwa \(not yet told, veil\)/);
    assert.deepEqual(watch(s, true), []);
});

test('the request stays whole in a small prompt', async () => {
    const s = await readySuite({ core: { tailBudget: 300 } });
    await s.say([]);
    assert.ok(s.tail().includes(requestText({ name: 'Oren', text: 'He forged the last rite of the old prior', id: RITE }).replaceAll('{{user}}', s.host.ctx.name1)));
});

test('a Continue: the request again with its own line while neither told nor held; after a telling or a hold, none', async () => {
    const s = await readySuite();
    await s.say([]);
    await s.cont(' He looks away.');
    assert.match(s.tail(), /\[Director\] In this reply, Oren lets/);
    assert.ok(s.tail().includes('This reply is being continued. If Oren already let it slip above, do not repeat it; only write the line.'));
    assert.equal(s.tail().match(FORGED).length, 1);
    assert.equal(s.now().turn, 1, 'nothing is stored by a Continue');
    for (const line of [REVEAL.replace('The story goes on', 'Another way'), '~ held Oren | why: danger']) {
        await s.swipe([line]);
        await s.cont(' And on.');
        assert.doesNotMatch(s.tail(), /\[Director\]/, line);
        assert.doesNotMatch(s.tail(), /Keep them back/, line);
    }
});

test('Regenerate: the secret once in the whole prompt, the same one asked again, and equal live', async () => {
    const s = await readySuite();
    await s.say(['~ npc Oren | trust: +1']);
    await s.regenerate('Once more.\n\n<Changes>\n~ npc Oren | trust: +1\n</Changes>');
    assert.match(s.tail(), /\[Director\] In this reply, Oren lets/);
    assert.equal(Object.values(s.sent()).join('\n').match(FORGED).length, 1);
    assert.ok(s.tail().includes(KEEP));
    assert.deepEqual(s.out(), [['oren', 1, 'missed']]);
    const was = JSON.stringify(s.host.head().domains);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains), was);
});

test('Diagnostics reads the counts from the live story while on, and has no line while off', async () => {
    const s = await readySuite();
    const tools = { problems: () => [], sent: () => null, replies: () => [], blocked: () => null };
    const page = () => createSbPort({ sdk: s.host.sdk, writes: { settings: s.host.settings, features: s.host.features }, tools, selectors: buildSelectors(() => s.host.ctx, s.host.sdk, tools) }).view('diagnostics').director;
    await s.say(['~ npc Oren | trust: +1']);
    assert.deepEqual(page(), ['Director: on. 2 people with secrets met, 2 ready. Asked 1, told 0, held 0, missed 1.', 'Made-up secrets: on. 0 written, 0 told. This session: 0 calls, 0 saved, 0 failed.']);
    s.set('ready.on', false);
    assert.deepEqual(page(), []);
});

test('a swipe asks for the same secret; the next reply goes on to the one waiting longest', async () => {
    const s = await readySuite();
    await s.say(['~ npc Oren | trust: +1']);
    await s.swipe(['~ npc Oren | trust: +1']);
    assert.deepEqual(s.out(), [['oren', 1, 'missed']]);
    await s.say([]);
    assert.equal(s.rows().at(-1).note, VEIL);
});

test('ids only are stored: no text, name or title in the receipts, the payloads or the slice', async () => {
    const s = await readySuite();
    await s.say([REVEAL]);
    await s.say(['~ npc Oren | trust: +1']);
    const mine = s.host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type.startsWith('director.ready'));
    assert.deepEqual(mine.map(receipt => receipt.type), ['director.ready.ask', 'director.ready.settle', 'director.ready.ask']);
    for (const stored of [...mine, s.ready()]) assert.doesNotMatch(JSON.stringify(stored), /Oren|forged|rite\b|"title"|steward/);
    assert.ok(mine.every(receipt => receipt.narrate === false));
});

test('what was sent, as a page shows it: the secrets are out of it; a prompt nobody sends has no request', async () => {
    const s = await readySuite();
    await s.say([]);
    const shown = redactRequest(s.tail());
    assert.match(shown, /Oren lets one true thing slip: 1 hidden note\. It is meant to come out now/);
    assert.doesNotMatch(shown, /forged/);
    const redact = redactSentOf(s.host.registry);
    assert.doesNotMatch(redact('story-director', s.tail()), /forged/);
    assert.doesNotMatch(redact('npc-state-delta', redact('story-director', s.tail())), /forged|steward|order by night/);
    const preview = JSON.stringify(s.host.turn.preview());
    assert.doesNotMatch(preview, /\[Director\] In this reply|Keep them back in this reply/);
    assert.match(preview, /Oren \(not yet told, rite\)/);
});

test('nobody to ask: no pack secrets met stores nothing; World events off asks nothing', async () => {
    const none = await readySuite({ records: people({ oren: { secrets: [] }, temiwa: { secrets: [] } }) });
    await none.say([]);
    assert.equal(none.ready(), undefined);
    const off = await readySuite({ features: { 'story-director.world-events': false } });
    await off.say([]);
    assert.equal(off.ready(), undefined);
    assert.doesNotMatch(off.tail(), /\[Director\]/);
    const early = await readySuite({ records: people({ oren: { seenCount: 2 }, temiwa: { present: false } }) });
    await early.say([]);
    assert.deepEqual([early.now().why, early.rows()], ['none', []]);
});

test('a Continue after the asked person is gone, dead or archived: no request, no "Keep them back", no throw', async () => {
    const s = await readySuite();
    await s.say([]);
    const id = s.rows()[0].person;
    const asked = change => {
        const state = structuredClone(s.host.head());
        change(state.domains.people.npcs, id);
        const tools = { settings: () => ({ on: true }), reply: { sid: s.now().sid } };
        const query = (name, args) => (name === ASKED ? queries[ASKED](state, args, tools) : []);
        return [queries['director.ready.now'](state, {}, tools).asked, askHook({ settings: tools.settings, state, query, chat: [] }, { type: 'continue' })];
    };
    assert.equal(asked(() => {})[1].lines.length, 1, 'still there, out of the scene: asked by their stored name');
    assert.deepEqual(asked((npcs, key) => { delete npcs[key]; }), [null, undefined]);
    assert.deepEqual(asked((npcs, key) => { npcs[key].archived = true; }), [null, undefined]);
    assert.deepEqual(asked((npcs, key) => { Object.assign(npcs[key], { lifeState: 'deceased', lifeStateCertainty: 'explicit' }); }), [null, undefined]);
});

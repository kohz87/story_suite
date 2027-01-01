// The pre-roll classifier (SPEC §4.5, MODULES §F16): its prompt, how its answer is read, and when
// beforeGenerate asks the model and what it returns.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CHAIN_LINE, CLASSIFIER_HEAD, MESSAGE_LIMIT, PRECHECK, PROMPT_BUDGET, checkLine, claimKey, classifierPrompt,
    createAssistPart, estimateTokens, hashText, normalizeDc, parseClassifierAnswer,
} from '../../../modules/assist/index.js';
import { NEVER, fakeModel, flush, manualTimer, on, reply, user, view } from './helpers/fakes.js';

const ACTION = 'I slip past the gate guard while he looks at the cart.';
const CHECK = '? check stealth — slipping past the gate guard | dc: hard';

function setup({ answers = [CHECK], settings = on({ classifier: true }), chat = [reply('The gate.'), user(ACTION)], kinds = ['check'], timer, timeoutMs, skip } = {}) {
    const callModel = fakeModel(...answers);
    const warnings = [];
    const state = { chat, settings, chatId: 'chat-1' };
    const part = createAssistPart({
        callModel,
        settings: () => state.settings,
        chat: () => state.chat,
        chatId: () => state.chatId,
        hasKind: kind => kinds.includes(kind),
        warn: text => warnings.push(text),
        ...(skip ? { skip } : {}),
        ...(timer ? { timer } : {}),
        ...(timeoutMs ? { timeoutMs } : {}),
    });
    const before = (v = view(), info) => part.hooks.beforeGenerate(v, info);
    return { part, callModel, warnings, state, before };
}

const keyOf = (index, text) => `${index}-${hashText(text)}`;

test('the prompt: a static head first, the message last, within its budget even for a long message', () => {
    const a = classifierPrompt('I pick the lock.');
    const b = classifierPrompt('I ask the innkeeper about the road.');
    assert.ok(a.startsWith(CLASSIFIER_HEAD) && b.startsWith(CLASSIFIER_HEAD), 'the same head, byte for byte');
    assert.ok(a.endsWith('I pick the lock.\n"""'));
    assert.ok(!CLASSIFIER_HEAD.includes('{{') && !/\d{3,}/.test(CLASSIFIER_HEAD), 'no names, macros or numbers that change');
    const long = classifierPrompt('word '.repeat(2000));
    assert.ok(estimateTokens(long) <= PROMPT_BUDGET, `${estimateTokens(long)} tokens`);
    assert.ok(long.length < CLASSIFIER_HEAD.length + MESSAGE_LIMIT + 20);
    assert.equal(PROMPT_BUDGET, 950);
    assert.ok(estimateTokens(CLASSIFIER_HEAD) < 450, 'the static part leaves room for the message');
});

test('reading the answer: one check line, none, or nothing usable', () => {
    assert.deepEqual(parseClassifierAnswer(CHECK).lines, [{
        op: '?', kind: 'check', name: 'stealth', text: 'slipping past the gate guard', labels: { dc: 'hard' }, raw: CHECK,
    }]);
    // Models drift: bullets, bold, a block around it, a sentence before it.
    assert.equal(parseClassifierAnswer(`- **? check stealth — slipping past | dc: hard**`).lines[0].name, 'stealth');
    assert.equal(parseClassifierAnswer(`<Changes>\n${CHECK}\n</Changes>`).lines[0].labels.dc, 'hard');
    assert.equal(parseClassifierAnswer(`Here it is:\n? check lockpicking — the chest | dc: 15`).lines[0].labels.dc, '15');
    assert.equal(parseClassifierAnswer(`? check Persuasion — the guard | dc: Normal | who: Lyra | stat: CHA | note: x`).lines[0].raw,
        '? check Persuasion — the guard | stat: CHA | who: Lyra');
    // Two lines: both, in order.
    assert.deepEqual(parseClassifierAnswer(`${CHECK}\n? check athletics — the wall | dc: easy`).lines.map(line => line.name), ['stealth', 'athletics']);
    for (const none of ['none', 'None.', '**none**', 'none (just talk)', 'No check']) assert.deepEqual(parseClassifierAnswer(none), { none: true }, none);
    for (const garbage of ['', 'The guard looks away.', '+ item Rope | qty: 1', '? check — | dc: hard', '? check stealth — the gate', '? check stealth | dc: impossible', '? check stealth | dc: 99', '? check a very long skill name here — x | dc: hard', '? roll stealth | dc: hard']) {
        assert.ok(parseClassifierAnswer(garbage).error, `"${garbage}" is not used`);
    }
});

test('difficulties and check lines are normalized and checked', () => {
    assert.equal(normalizeDc('Hard'), 'hard');
    assert.equal(normalizeDc('12'), '12');
    assert.equal(normalizeDc('0'), null);
    assert.equal(normalizeDc('41'), null);
    for (const word of ['easy', 'fair', 'normal', 'hard', 'very hard', 'near impossible', 'novice', 'apprentice', 'adept', 'expert', 'master', 'grandmaster', 'legend']) assert.equal(normalizeDc(word), word);
    assert.equal(normalizeDc('Very  Hard.'), 'very hard');
    assert.equal(normalizeDc('impossible'), null);
    assert.equal(parseClassifierAnswer('? check climbing — the gap | dc: near impossible').lines[0].raw, '? check climbing — the gap | dc: near impossible');
    assert.match(parseClassifierAnswer('? check climbing | dc: tough').error, /dc: novice, apprentice, adept, expert, master, grandmaster, legend or a number/);
    assert.equal(checkLine({ op: '+', kind: 'check', name: 'stealth', labels: { dc: 'hard' } }), null);
    assert.equal(checkLine(null), null);
    assert.equal(checkLine({ op: '?', kind: 'check', name: 'stealth', text: 'x'.repeat(400), labels: { dc: 'hard' } }).text.length, 160);
});

test('a vs: names who opposes the try: kept as opposed (no person looked up), through a reader line and a stored line alike; nobody is no one', () => {
    const [line] = parseClassifierAnswer('? check stealth — past the gate | dc: novice | vs: the gate guard | who: you').lines;
    assert.deepEqual(line.labels, { dc: 'novice', opposed: 'the gate guard' });
    assert.equal(line.raw, '? check stealth — past the gate | dc: novice | opposed: the gate guard');
    assert.deepEqual(checkLine(structuredClone(line)), line, 'a stored line reads the same on Re-read');
    for (const nobody of ['none', 'Nobody.', 'no one', '-']) assert.deepEqual(parseClassifierAnswer(`? check stealth — past | dc: novice | vs: ${nobody}`).lines[0].labels, { dc: 'novice' });
});

test('off (the default): nothing, and no model call', async () => {
    const { before, callModel } = setup({ settings: on() });
    assert.equal(await before(), null);
    const defaults = setup({ settings: {} });
    assert.equal(await defaults.before(), null);
    assert.equal(callModel.calls.length + defaults.callModel.calls.length, 0);
});

test('on, with an uncertain action: one call, then the pre-roll command and the tail line', async () => {
    const { before, callModel } = setup({ settings: on({ classifier: true }) });
    const out = await before();
    assert.equal(callModel.calls.length, 1);
    assert.equal(callModel.calls[0].prompt, classifierPrompt(ACTION, [], [], { reply: 'The gate.' }));
    assert.deepEqual(callModel.calls[0].options, { maxTokens: 8000, role: 'quick' });
    assert.deepEqual(out, {
        lines: [CHAIN_LINE],
        commands: [{
            type: PRECHECK,
            payload: { key: keyOf(1, ACTION), lines: [{ op: '?', kind: 'check', name: 'stealth', text: 'slipping past the gate guard', labels: { dc: 'hard' }, raw: CHECK }], rollChain: true, rankFromTwo: true, skillsPass: true, normalWord: true, rollTeaches: true, rankTasks: true },
        }],
    });
});

test('none and garbage answers give nothing; garbage is logged', async () => {
    const none = setup({ answers: ['none'] });
    assert.equal(await none.before(), null);
    assert.equal(none.part.queries['assist.status']().classifier.last.outcome, 'none');
    assert.deepEqual(none.warnings, []);

    const garbage = setup({ answers: ['The guard does not notice you.'] });
    assert.equal(await garbage.before(), null);
    assert.equal(garbage.part.queries['assist.status']().classifier.last.outcome, 'unreadable');
    assert.equal(garbage.warnings.length, 1);
});

test('a failed or timed-out call is logged and ignored; a late answer is dropped', async () => {
    const failing = setup({ answers: [new Error('connection refused')] });
    assert.equal(await failing.before(), null);
    assert.match(failing.warnings[0], /connection refused/);

    const timer = manualTimer();
    const slow = setup({ answers: [NEVER], timer });
    const pending = slow.before();
    await flush();
    assert.equal(timer.lastMs, 40000, 'forty seconds by default');
    timer.fire();
    assert.equal(await pending, null);
    const last = slow.part.queries['assist.status']().classifier.last;
    assert.equal(last.outcome, 'timeout');
    assert.match(last.message, /within 40 s/);

    // A real timer, briefly.
    const quick = setup({ answers: [NEVER], timeoutMs: 5 });
    assert.equal(await quick.before(), null);
    assert.equal(quick.part.queries['assist.status']().classifier.last.outcome, 'timeout');
});

test('only a new message: not for swipe, continue, quiet or impersonate, nor when the last message is a reply', async () => {
    const { before, callModel, state } = setup();
    for (const type of ['swipe', 'continue', 'quiet', 'impersonate']) assert.equal(await before(view({ settings: state.settings }), { type }), null, type);
    state.chat = [reply('The gate.'), user(ACTION), reply('You wait.')];
    assert.equal(await before(), null, 'a swipe or continue without the type');
    state.chat = [reply('The gate.'), user('   ')];
    assert.equal(await before(), null, 'an empty message');
    assert.equal(callModel.calls.length, 0);
    state.chat = [reply('The gate.'), user(ACTION)];
    assert.ok(await before(view(), { type: 'regenerate' }), 'a regenerate of the reply to a new message');
});

test('a rerun after a time-out, a failed call or an unreadable answer asks again; after an answer it does not', async () => {
    const { before, callModel } = setup({ answers: [new Error('connection refused'), 'gibberish that is no check', CHECK] });
    assert.equal(await before(), null, 'the failed call');
    assert.equal(await before(view(), { type: 'regenerate' }), null, 'the unreadable answer');
    const third = await before(view(), { type: 'regenerate' });
    assert.ok(third, 'the third try rolls');
    assert.deepEqual(await before(view(), { type: 'regenerate' }), third, 'then the answer is reused');
    assert.equal(callModel.calls.length, 3);
});

test('once per message: a regenerate asks no more after an answer, check or none; a claim on the line of history says it is done', async () => {
    const { before, callModel, state } = setup({ answers: ['none'] });
    assert.equal(await before(), null);
    assert.equal(await before(view(), { type: 'regenerate' }), null);
    assert.equal(callModel.calls.length, 1);
    // The same text in another chat, or another message, is asked about.
    state.chatId = 'chat-2';
    await before();
    state.chat = [...state.chat, reply('…'), user('I climb the wall.')];
    await before();
    assert.equal(callModel.calls.length, 3);

    const fresh = setup();
    const claims = { [claimKey(keyOf(1, ACTION))]: true };
    assert.equal(await fresh.before(view({ claims })), null, 'already pre-rolled (after a reload, say)');
    assert.equal(fresh.callModel.calls.length, 0);
});

test('without a module that keeps checks, nothing is asked', async () => {
    const { before, callModel, part } = setup({ kinds: [] });
    assert.equal(await before(), null);
    assert.equal(callModel.calls.length, 0);
    assert.equal(part.queries['assist.status']().classifier.last.outcome, 'skipped');
});

test('settings come from the view when none are injected', async () => {
    const callModel = fakeModel(CHECK);
    const part = createAssistPart({ callModel, chat: () => [user(ACTION)], chatId: () => 'c', hasKind: () => true, warn: () => {} });
    const asked = [];
    const v = { ...view(), settings: id => { asked.push(id); return on({ classifier: true }); } };
    assert.ok(await part.hooks.beforeGenerate(v));
    assert.deepEqual(asked, ['story-block']);
});


test('a successful classification survives a live claim, then prepares one new roll after retraction', async () => {
    const { before, callModel } = setup();
    const first = await before();
    assert.ok(first);
    const claims = { [claimKey(keyOf(1, ACTION))]: true };
    assert.equal(await before(view({ claims })), null);
    assert.deepEqual(await before(view(), { type: 'regenerate' }), first);
    assert.equal(callModel.calls.length, 1);
});

test('"Send without the RPG for now": no classifier call and no pre-roll, and the swipe of that reply stays quiet (replay == live)', async () => {
    const flag = { on: true, peek: () => flag.on };
    const { before, callModel, state } = setup({ skip: flag });
    assert.equal(await before(view(), { type: 'normal' }), null, 'no pre-roll command');
    assert.equal(callModel.calls.length, 0, 'no classifier call');
    // The reply is captured: the flag goes. A swipe of that reply is still not asked about.
    flag.on = false;
    state.chat = [...state.chat, reply('He does not look.')];
    assert.equal(await before(view(), { type: 'swipe' }), null, 'the swipe matches the send');
    assert.equal(callModel.calls.length, 0);
    // The next message is classified as usual.
    state.chat = [...state.chat, user('I pick the lock quietly.')];
    assert.ok(await before(view(), { type: 'normal' }), 'asked again once the flag is gone');
    assert.equal(callModel.calls.length, 1);
});

test('without the skip flag nothing changes: asked, rolled, and a swipe reuses the answer', async () => {
    const { before, callModel, state } = setup({ skip: { peek: () => false } });
    const live = await before(view(), { type: 'normal' });
    assert.equal(callModel.calls.length, 1);
    state.chat = [...state.chat, reply('He does not look.')];
    assert.deepEqual(await before(view(), { type: 'swipe' }), live, 'a swipe prepares the same roll');
    assert.equal(callModel.calls.length, 1);
});

test('a regenerate after the reader added a skill asks again, its prompt naming the skill; the same skills reuse the answer', async () => {
    const { before, callModel } = setup({ answers: [CHECK, '? check Fade — slipping past the gate guard | dc: hard'] });
    const withSkills = names => ({ ...view(), query: id => (id === 'skills.list' ? names.map(name => ({ name })) : null) });
    assert.ok(await before(withSkills([])));
    assert.equal(callModel.calls.length, 1);
    const again = await before(withSkills(['Fade']), { type: 'regenerate' });
    assert.equal(callModel.calls.length, 2, 'asked anew');
    assert.match(callModel.calls.at(-1).prompt, /The reader's own skills [^\n]*: Fade\n/u);
    assert.equal(again.commands[0].payload.lines[0].name, 'Fade');
    assert.deepEqual(await before(withSkills(['Fade']), { type: 'regenerate' }), again);
    assert.equal(callModel.calls.length, 2, 'the same skills: the answer is reused');
});

test('the lasting note is told to the pre-roll, and a changed one asks again', async () => {
    const { before, callModel } = setup({ answers: [CHECK, CHECK] });
    const withNote = always => ({ ...view(), query: id => (id === 'scene.you' ? { always } : null) });
    await before(withNote('strong as ten'));
    assert.match(callModel.calls[0].prompt, /Always true of the reader's character[^\n]*: strong as ten\n/u);
    await before(withNote('strong as ten'), { type: 'regenerate' });
    assert.equal(callModel.calls.length, 1);
    await before(withNote('weak again'), { type: 'regenerate' });
    assert.equal(callModel.calls.length, 2);
});

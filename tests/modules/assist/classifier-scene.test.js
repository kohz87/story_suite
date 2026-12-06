// The classifier sees the scene: the context line (place, time of day, weather, the end of the last reply) and its budget order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSIFIER_HEAD, PROMPT_BUDGET, classifierPrompt, createAssistPart, estimateTokens } from '../../../modules/assist/index.js';
import { sceneLine, sceneOf, storyText } from '../../../modules/assist/classifier-parts/scene-line.js';
import { fakeModel, on, reply, user, view } from './helpers/fakes.js';

const LEAD = 'The story just before the message:';
const tail = prompt => prompt.slice(CLASSIFIER_HEAD.length + 1);
const BODY = 'Rain hammers the dock. Odo shrugs.\n<!-- hidden note -->\n+ place Dock\n- item Rope\n~ time 5m\n? check x\n<Changes>\n+ item Rope\n</Changes>';

test('the context line: place, time of day, weather, then the quote; nothing from the Changes block, comments or change lines', () => {
    const chat = [reply(BODY), user('I climb the mast.')];
    const answers = { 'scene.place': { name: 'Gull Dock' }, 'time.now': { minutes: 22 * 60 }, 'scene.weather': { text: 'a howling gale' } };
    const seen = { ...view(), query: name => answers[name] ?? null };
    const prompt = classifierPrompt('I climb the mast.', [], [], sceneOf(seen, chat, 1));
    assert.equal(tail(prompt), `${LEAD} Gull Dock, night, a howling gale. "Rain hammers the dock. Odo shrugs."\n"""\nI climb the mast.\n"""`);
});

test('unknown parts are left out with their comma; no reply leaves the quote out; nothing known leaves the line out', () => {
    assert.equal(sceneLine({ place: 'Gull Dock', time: '', weather: '', reply: '' }), `${LEAD} Gull Dock.\n`);
    assert.equal(sceneLine({ place: '', time: 'morning', weather: 'fog', reply: '' }), `${LEAD} morning, fog.\n`);
    assert.equal(sceneLine({ place: '', time: '', weather: '', reply: 'It ends.' }), `${LEAD} "It ends."\n`);
    assert.equal(sceneLine({ place: '', time: '', weather: '', reply: '' }), '');
    assert.equal(classifierPrompt('Hi.'), `${CLASSIFIER_HEAD}\n"""\nHi.\n"""`);
    const chat = [user('first')];
    assert.equal(sceneOf(view(), chat, 0).reply, '');
});

test('a long reply is cut to about 400 code points from the start, at a word boundary, with a leading ellipsis', () => {
    const words = Array.from({ length: 300 }, (_, at) => `word${at}`).join(' ');
    const line = sceneLine({ place: '', time: '', weather: '', reply: words });
    const quote = line.slice(`${LEAD} "`.length, -2);
    assert.ok(quote.startsWith('…word') && quote.endsWith('word299'), quote);
    assert.ok(Array.from(quote).length <= 400 && Array.from(quote).length > 380, String(Array.from(quote).length));
    assert.ok(words.endsWith(quote.slice(1)), 'a true tail of the reply');
    assert.match(quote, /^…word\d+ /u, 'starts on a whole word');
});

test('macros and triple quotes in the reply are defused', () => {
    const line = sceneLine({ reply: 'He said {{user}} """ now' });
    assert.ok(!line.includes('{{') && !line.includes('"""'), line);
    assert.equal(storyText('A <!-- b --> B\n<!-- open'), 'A B');
});

test('budget order: the quote is shortened first; the head and the whole message stay', () => {
    const many = Array.from({ length: 6 }, (_, at) => ({ name: `Companion Number${at}`, skills: Array.from({ length: 12 }, (__, n) => `Long Skill Name ${n}`) }));
    const scene = { place: 'Gull Dock', time: 'night', weather: 'gale', reply: 'word '.repeat(300) };
    const message = 'word '.repeat(2000);
    const small = classifierPrompt(message, [], [], scene);
    const full = classifierPrompt(message, ['Archery', 'Stealth', 'Lore'], many, scene);
    for (const prompt of [small, full]) {
        assert.ok(estimateTokens(prompt) <= PROMPT_BUDGET, `${estimateTokens(prompt)} tokens`);
        assert.ok(prompt.startsWith(CLASSIFIER_HEAD));
        assert.ok(prompt.includes(`${LEAD} Gull Dock, night, gale.`));
    }
    // A tighter room shortens the quote first, then drops it with the line's quote part, never the head or the message.
    const roomy = sceneLine(scene, 1000);
    const tight = sceneLine(scene, 120);
    assert.ok(tight.length <= 120 && tight.length < roomy.length && tight.includes('…'), tight);
    assert.equal(sceneLine(scene, 40), '');
    assert.equal(full.split('\n"""\n')[1].length > 700, true, 'the message keeps its cut');
});

test('beforeGenerate sends the scene line, and a swipe reads the reply before the reader\'s message', async () => {
    const callModel = fakeModel('none');
    const chat = [reply('Old news.'), user('I wait.'), reply('The tide turns.')];
    const part = createAssistPart({ callModel, settings: () => on({ classifier: true }), chat: () => chat, chatId: () => 'c', hasKind: () => true, warn: () => {} });
    await part.hooks.beforeGenerate(view(), { type: 'swipe' });
    assert.match(callModel.calls[0].prompt, /The story just before the message: "Old news\."\n"""\nI wait\./u);
});

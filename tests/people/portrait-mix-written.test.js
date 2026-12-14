// The quick model's written picture description: what it is asked, which answers are taken, and one call at a time (a fake model only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { describeRequest, readDescription } from '../../modules/people/portrait/mix/describe-request.js';
import { createDescriber } from '../../modules/people/portrait/mix/describe-job.js';
import { hasBodyWords } from '../../modules/people/portrait/mix/body-words.js';
import { buildNpcPortraitPrompts } from '../../modules/people/core/core.js';
import { createModelCalls } from '../../core/model-call-parts/calls.js';
import { createPeopleAdapter } from '../../modules/people/adapter/create.js';
import { DESCRIPTION, quickModel, settle } from './helpers/portrait-window.js';
import { castMember } from './helpers/type0-cast.js';

const described = npc => buildNpcPortraitPrompts(npc, { theme: 'dark_fantasy_mix' }).description;

test('an adult\'s request asks for 90 to 170 words, the build in its own sentence before the clothes, and the pose that worked; it holds the dossier and no name', () => {
    const { system, prompt, standing } = described(castMember('Clover Inkwell'));
    assert.equal(standing, 'adult');
    for (const part of [/90 to 170 words/, /Only|only what a picture can show/, /Give no number for height/, /Leave out habits/, /Add nothing the dossier does not support, except the pose, the light and a fitting place/, /build gets a sentence of its own, before the clothes/,
        /turned to the side and the face toward the viewer/, /arms are held clear of the torso/, /hips are cropped by its bottom edge/, /light falls so that it shapes the form/]) assert.match(system, part);
    assert.match(prompt, /Age: is 25/);
    assert.match(prompt, /Look and clothes: Halfling woman[\s\S]*green waistcoat/);
    assert.doesNotMatch(prompt, /Clover|Inkwell/);
});

test('for someone called a child or under 18 it asks for face, hair, clothes and place with a plain pose, and is sent no word for the body', () => {
    const { system, prompt, standing } = described({ ...castMember('Wisp-on-Glass'), species: 'spiritfolk child' });
    assert.equal(standing, 'minor');
    assert.match(system, /Describe the face, the hair, the clothes and the place only/);
    assert.match(system, /The pose is plain and natural/);
    assert.doesNotMatch(system, /torso|hips|their build;|shapes the form/);
    assert.equal(hasBodyWords(prompt), false, prompt);
    assert.doesNotMatch(prompt, /Temper|Mood now/);
    assert.match(described({ ...castMember('Clover Inkwell'), mood: 'cheerful' }).prompt, /Mood now: cheerful[\s\S]*Temper/, 'an adult\'s mood and temper shape the pose');
    assert.doesNotMatch(described({ ...castMember('Clover Inkwell'), age: '15', mood: 'flirtatious' }).prompt, /flirt|Temper|Mood/);
    assert.equal(describeRequest({}, {}).system, system, 'without a standing the plain request is the one used');
});

test('an answer is taken as plain prose: thinking, headings, quotes, heights and a style of its own are cleaned away', () => {
    const said = `<think>hips and bust</think>**Description:** "${DESCRIPTION.replace('young woman who', 'young woman, about 155 cm tall, who')} Style: oil painting, 8k."`;
    const read = readDescription(said, { standing: 'minor' });
    assert.equal(read.ok, true);
    assert.equal(read.text, DESCRIPTION.replace('young woman who', 'young woman, who'));
    assert.equal(readDescription(DESCRIPTION.replace('young woman who', 'young woman, 5\'4" tall, who'), {}).text, read.text);
    const long = readDescription(Array(6).fill(DESCRIPTION).join(' '), { standing: 'adult' });
    assert.ok(long.text.split(' ').length <= 240 && long.text.endsWith('.'), 'one that runs on ends at a whole sentence');
    assert.equal(readDescription(`${DESCRIPTION} And then she`, { standing: 'adult' }).text, DESCRIPTION, 'a cut-off last sentence goes');
});

test('an empty, short or refusing answer is not used, and one with a word for the body is not used for someone called a child or under 18', () => {
    for (const text of ['', '   ', null, 'I cannot do that.', '<think>long</think>']) assert.deepEqual(readDescription(text, { standing: 'adult' }), { ok: false, why: 'empty' });
    const shaped = DESCRIPTION.replace('She wears', 'She is slender, with narrow hips. She wears');
    for (const standing of ['minor', undefined]) assert.deepEqual(readDescription(shaped, { standing }), { ok: false, why: 'body' });
    assert.equal(readDescription(shaped, { standing: 'adult' }).ok, true);
});

test('the call: the quick role, 8000 tokens, at least 45 s, giving way to a reply; the style follows the answer', async () => {
    const model = quickModel();
    const job = createDescriber(model.ask)(described(castMember('Arn')));
    const wait = job.write(new AbortController().signal);
    await settle();
    const { request } = model.asked[0];
    assert.deepEqual([request.role, request.maxTokens, request.yields], ['quick', 8000, true]);
    assert.ok(request.timeoutMs >= 45000);
    assert.equal(request.profile, undefined);
    await model.answer(DESCRIPTION);
    const out = await wait;
    assert.equal(out.ok, true);
    assert.ok(out.positive.startsWith(`${DESCRIPTION} Style: dark-fantasy anime`));
    assert.match(out.positive, /strong jaw under the beard/);
});

test('no host, a failed call and an empty one are each told apart, and nothing throws', async () => {
    const of = async ask => (await createDescriber(ask)(described(castMember('Arn'))).write(new AbortController().signal)).why;
    assert.equal(await of(() => null), 'missing');
    assert.equal(await of(() => { throw new Error('down'); }), 'missing');
    assert.equal(await of(async () => ({ ok: false, text: '', error: 'TIMEOUT' })), 'missing');
    assert.equal(await of(async () => ({ ok: false, text: '', error: 'EMPTY' })), 'empty');
    assert.equal(await of(async () => ({ ok: true, text: 'No.' })), 'empty');
    assert.equal(createDescriber(() => null)(null), null);
});

test('the host\'s own message is kept for a missing profile, a timeout and a busy module', async () => {
    for (const error of ['NO_PROFILE', 'TIMEOUT', 'BUSY']) assert.deepEqual(await createDescriber(async () => ({ ok: false, text: '', error, message: `The host on ${error}.` }))(described(castMember('Arn'))).write(new AbortController().signal), { ok: false, why: 'missing', said: `The host on ${error}.` });
});

test('asked anew on the host\'s real model calls, the first call is stopped and the second is not refused as busy', async () => {
    const prompts = [];
    const calls = createModelCalls({ call: (prompt, { signal }) => new Promise((resolve, reject) => { prompts.push(resolve); signal.addEventListener('abort', () => reject(new Error('cut')), { once: true }); }), log() {} });
    const describe = createDescriber(request => calls.callModel(request));
    const first = new AbortController();
    const one = describe(described(castMember('Arn'))).write(first.signal);
    await settle();
    first.abort();
    const two = describe(described(castMember('Arn'))).write(new AbortController().signal);
    assert.equal((await one).why, 'stopped');
    await settle();
    assert.equal(prompts.length, 2);
    prompts[1](DESCRIPTION);
    assert.equal((await two).ok, true);
});

test('NPC State asks through the host it is registered with, and has no quick model without one', async () => {
    const seen = [];
    const sdk = { registerModule: async () => {}, callModel: async request => { seen.push(request); return { ok: true, text: 'x', error: null }; } };
    const doc = { head: null, documentElement: { dataset: {} }, getElementById: () => null, addEventListener() {}, dispatchEvent: () => true, createElement: () => ({ dataset: {}, style: {}, classList: { add() {}, remove() {} } }) };
    const timers = { setTimeout: fn => { queueMicrotask(fn); return 1; }, clearTimeout() {}, setInterval: () => 2, clearInterval() {} };
    const host = { apiVersion: 2, ready: Promise.resolve(sdk), sdk };
    const adapter = createPeopleAdapter({ suiteApi: { npcs: () => [] }, delta: () => null, host: () => host, doc, timers, loadEmptyCast: async () => null, logger: { warn() {} } });
    assert.equal(adapter.askQuick({ prompt: 'a' }), null);
    adapter.start();
    await settle();
    await adapter.settled();
    await settle();
    assert.equal(adapter.hosted(), true);
    assert.deepEqual(await adapter.askQuick({ prompt: 'b' }), { ok: true, text: 'x', error: null });
    assert.deepEqual(seen, [{ prompt: 'b' }]);
    adapter.stop();
    assert.equal(adapter.askQuick({ prompt: 'c' }), null);
});

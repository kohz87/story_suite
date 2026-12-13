// The shipped Arsveil-Type0 pack on the real host: Moonlily comes into a chat, the picture step gives her dossier her portrait and her moon form's as file
// references, the people answers show the moon form's while a `~ npc | form:` line has her in it and her own after; a swipe, a Re-read, a delete, a rebuild
// and a reload agree, the reader's own picture and a removal hold, also when the pack's picture changes, and a pack without form portraits stores what it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePack } from '../../packs/validate.js';
import { dropFormPortrait, keepFormPortrait } from '../../modules/people/runtime/form-portrait-keep.js';
import { createPortraitMisses } from '../../modules/people/runtime/cast-portrait-misses.js';
import { normalizeCast } from '../../modules/people/dossier/cast-dossier.js';
import { portraitFileRecordFor } from '../../modules/people/portrait/portrait-file.js';
import { peopleRig } from './helpers/people-rig.js';

globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the runtime part's imports load
const { createCastSyncPart } = await import('../../modules/people/runtime/runtime-cast-sync.js');

const root = new URL('../../examples/packs/arsveil-type0/', import.meta.url);
const PACK = validatePack(readFileSync(new URL('pack.json', root), 'utf8')).pack;
const ENTRY = PACK.content.cast.find(person => person.id === 'moonlily');
const FORM = 'Moon form';
const bytesOf = file => new Uint8Array(readFileSync(new URL(`portraits/${file}`, root)));
const pathOf = file => portraitFileRecordFor(bytesOf(file), 'image/webp').path;
const OWN = pathOf('moonlily.webp');
const MOON = pathOf('moonlily-moon.webp');
const settle = () => new Promise(resolve => setTimeout(resolve, 40));
const changes = (...lines) => `The story goes on.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;

// The real picture step (runtime-cast-sync.js) over a rig's cache: `entry` is the pack's, `picture(file)` the file the pack answers a name with.
// `unmet`: the cast list does not hold her yet, and only a question by her exact name finds her entry (a `+ npc` line's dossier).
function pictureStep(t, rig, { entry = ENTRY, picture = file => file, unmet = false } = {}) {
    const files = new Set();
    t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
        if (url === '/api/files/verify') return { ok: true, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, files.has(path)])) };
        if (url === '/api/files/upload') { asked.uploads += 1; files.add(`/user/files/${JSON.parse(options.body).name}`); return { ok: true, json: async () => ({}) }; }
        throw new Error(`unexpected ${url}`);
    });
    const asked = { entry, picture, unmet, uploads: 0 };
    const person = () => ({ key: 'arsveil-type0:moonlily', pack: 'arsveil-type0', id: 'moonlily', name: 'Moonlily', aliases: [], met: { on: 0, where: 'the gate' }, alive: true, entry: asked.entry });
    const key = rig.live.chatKey;
    const adapter = { castMade: () => ({ 'arsveil-type0:moonlily': { name: 'Moonlily' } }), packNames: () => ({ 'arsveil-type0': 'Arsveil' }),
        castAnswer: name => (name === ENTRY.name ? [{ ...person(), met: null }] : []),
        packPortraitUrl: (_pack, file) => `data:image/webp;base64,${Buffer.from(bytesOf(asked.picture(file))).toString('base64')}` };
    const part = createCastSyncPart({ castPortraitMisses: createPortraitMisses(), fillsInFlight: new Set() }, {
        castList: () => normalizeCast(asked.unmet ? [] : [person()]), chatHeadMark: () => 1, chatHeadUnchanged: () => true, chatHydrationStatus: () => 'ready', noteChatLineage() {}, ensureFreshMutationBoundary: async () => true,
        getChatKey: () => key, getChatState: () => rig.live.state, latestMessageId: () => 1, persistCritical() {}, renderDossier() {}, requestHeaders: () => ({}), setChatState: (_key, state) => { rig.live.state = state; }, adapterMeters: () => adapter, updateInjection() {},
    });
    return { asked, files, due: part.castPortraitDue, run: async () => { const did = await part.castSync(); await rig.publish(() => {}); return did; } };
}
const row = rig => rig.host.sdk.query('people.list', {}).find(person => person.name === ENTRY.name);
const shown = rig => { const list = row(rig)?.portrait; assert.equal(rig.host.sdk.query('people.dossier', { name: 'Moonlily' })?.portrait, list, 'the dossier and the People list show the same'); return list; };
const stored = rig => Object.values(rig.host.head().domains.people.npcs).find(person => person.name === ENTRY.name);
const rebuilt = (rig, why) => { const live = JSON.stringify(rig.host.head().domains); rig.host.store.rebuild(); assert.equal(JSON.stringify(rig.host.head().domains), live, why); };
async function begin(t, options) {
    const rig = await peopleRig(t, { linesMode: true });
    await rig.reply('Moonlily lands on the rail.');
    const step = pictureStep(t, rig, options);
    assert.equal(await step.run(), true);
    return { rig, step };
}
const say = async (rig, ...lines) => { await rig.host.send('And then?', lines.length ? changes(...lines) : 'The story goes on.'); await settle(); await rig.settle(); };

test('Moonlily goes into her moon form and back: every people answer shows that form\'s picture, then her own', async t => {
    const { rig, step } = await begin(t);
    assert.equal(shown(rig), OWN);
    assert.deepEqual(stored(rig).formPortraits.map(({ form, path }) => [form, path]), [[FORM, MOON]], 'a file reference in the dossier, given with the dossier itself');
    assert.equal(JSON.stringify(rig.host.ctx.chatMetadata).includes('base64,') || JSON.stringify(rig.host.ctx.chat).includes('base64,'), false, 'no picture in the chat');
    assert.deepEqual(stored(rig).appearanceForms.map(form => Object.keys(form).sort()), [['appearance', 'body', 'name']], 'the form itself holds no file name');
    assert.equal('formPortraits' in rig.host.sdk.query('people.dossier', { name: 'Moonlily' }), false, 'the rows do not leave the dossier');
    assert.equal(step.due(), false, 'nothing more to give');
    await say(rig, `~ npc Moonlily | form: ${FORM}`);
    assert.equal(stored(rig).currentForm, FORM);
    assert.equal(shown(rig), MOON);
    rebuilt(rig, 'rebuild equals live');
    await say(rig, '~ npc Moonlily | form: own');
    assert.equal(shown(rig), OWN);
    rebuilt(rig, 'rebuild equals live, back in her own form');
});

test('a swipe, a swipe back, a Re-read, a delete and a reload agree', async t => {
    const { rig } = await begin(t);
    await say(rig, `~ npc Moonlily | form: ${FORM}`);
    await rig.host.swipe('She stays small.');
    await settle(); await rig.settle();
    assert.equal(shown(rig), OWN, 'the swipe took the form back');
    await rig.host.st.swipeTo(rig.host.store.headIndex(), 0);
    await settle(); await rig.settle();
    assert.equal(shown(rig), MOON, 'swiped back');
    assert.equal((await rig.host.sdk.reread(rig.host.store.headIndex())).ok, true);
    await settle(); await rig.settle();
    assert.equal(shown(rig), MOON, 'Re-read');
    await say(rig, '~ npc Moonlily | form: own');
    assert.equal(shown(rig), OWN);
    await rig.host.st.deleteMessage(rig.host.store.headIndex());
    await settle(); await rig.settle();
    assert.equal(shown(rig), MOON, 'the delete took the way back with it');
    await rig.host.ctx.saveChat();   // (SillyTavern saves the chat after a delete)
    const again = await rig.reload();
    await again.settle();
    assert.equal(shown(again), MOON, 'a reload');
    assert.deepEqual(stored(again).formPortraits, stored(rig).formPortraits);
    const step = pictureStep(t, again);
    assert.equal(step.due(), false, 'and nothing is asked for again');
});

test('the reader\'s own picture of the form wins, and a removed one is not put back, also when the pack\'s changes', async t => {
    const { rig, step } = await begin(t);
    await say(rig, `~ npc Moonlily | form: ${FORM}`);
    const her = () => rig.live.state.npcs.find(npc => npc.name === ENTRY.name);
    const mine = { ...portraitFileRecordFor(bytesOf('wisp.webp'), 'image/webp'), sourceName: 'mine.webp' };
    keepFormPortrait(rig.live.state, her(), FORM, mine, () => true);
    await rig.publish(() => {});
    assert.equal(shown(rig), mine.path);
    step.asked.picture = file => (file === 'moonlily-moon.webp' ? 'clover.webp' : file);
    assert.equal(step.due(), false);
    assert.equal(await step.run(), false);
    assert.equal(shown(rig), mine.path, 'the pack\'s new picture does not take its place');
    assert.equal(dropFormPortrait(rig.live.state, her(), FORM), true);
    await rig.publish(() => {});
    assert.equal(shown(rig), OWN, 'without one, her own portrait shows');
    assert.deepEqual(stored(rig).formPortraits, [{ form: FORM, removed: true }]);
    assert.equal(step.due(), false);
    assert.equal(await step.run(), false);
    assert.equal(shown(rig), OWN, 'not put back');
    assert.equal(dropFormPortrait(rig.live.state, her(), FORM), false, 'nothing left to take away');
});

test('a chat from before the pack had the picture gets it at the next look, and keeps it when the pack\'s changes, as the main portrait', async t => {
    const bare = { ...ENTRY, forms: ENTRY.forms.map(({ portrait, ...form }) => form) };
    const { rig, step } = await begin(t, { entry: bare });
    assert.equal(Object.hasOwn(stored(rig), 'formPortraits'), false, 'a pack without form portraits stores no new field');
    assert.equal(step.due(), false, 'and nothing is asked for');
    await say(rig, `~ npc Moonlily | form: ${FORM}`);
    assert.equal(shown(rig), OWN, 'a form without a picture shows her own');
    const before = structuredClone(stored(rig));
    step.asked.entry = ENTRY;
    assert.equal(step.due(), true);
    assert.equal(await step.run(), true);
    assert.equal(shown(rig), MOON);
    const { formPortraits, ...rest } = stored(rig);
    assert.equal(formPortraits.length, 1);
    assert.deepEqual(rest, before, 'nothing else of her dossier changed');
    step.asked.picture = () => 'clover.webp';
    assert.equal(step.due(), false);
    assert.equal(shown(rig), MOON);
});

test('a form named another way is not found (the forms\' own matching: the whole name, without regard to case)', async t => {
    const { rig } = await begin(t);
    await say(rig, `~ npc Moonlily | form: ${FORM.toUpperCase()}`);
    assert.equal(shown(rig), MOON);
    await say(rig, '~ npc Moonlily | form: own');
    await say(rig, '~ npc Moonlily | form: moonlit');
    assert.equal(stored(rig).currentForm ?? '', '', 'not one of her forms: the line is refused');
    assert.equal(shown(rig), OWN);
});

test('a dossier made while she is unmet gets the form\'s picture too, by her own name', async t => {
    const { rig } = await begin(t, { entry: { ...ENTRY, forms: ENTRY.forms.map(({ portrait, ...form }) => form) } });
    const step = pictureStep(t, rig, { unmet: true });
    assert.equal(step.due(), true);
    assert.equal(await step.run(), true);
    assert.deepEqual(stored(rig).formPortraits.map(({ form, path }) => [form, path]), [[FORM, MOON]]);
});

test('a swipe of the very reply the pictures were given at leaves one record and writes no file again', async t => {
    const { rig, step } = await begin(t);
    const before = structuredClone(stored(rig).formPortraits);
    assert.equal(step.asked.uploads, 2, 'her own and the form\'s');
    await rig.host.swipe('Moonlily lands on the roof.');
    await settle(); await rig.settle();
    await step.run();
    assert.deepEqual(stored(rig).formPortraits.map(({ form, path }) => [form, path]), before.map(({ form, path }) => [form, path]));
    assert.equal(step.asked.uploads, 2);
    rebuilt(rig, 'rebuild equals live');
});

test('a Moonlily met while the pack still called it "Moon form (new and full moon)" gets the picture for that form', async t => {
    const older = 'Moon form (new and full moon)';
    const { rig, step } = await begin(t, { entry: { ...ENTRY, forms: ENTRY.forms.map(({ portrait, ...form }) => ({ ...form, name: older })) } });
    step.asked.entry = ENTRY;
    assert.equal(step.due(), true);
    assert.equal(await step.run(), true);
    assert.deepEqual(stored(rig).formPortraits.map(({ form, path }) => [form, path]), [[older, MOON]]);
    assert.deepEqual(stored(rig).appearanceForms.map(form => form.name), [older], 'her form keeps its name');
    assert.equal(step.due(), false);
    await say(rig, `~ npc Moonlily | form: ${older}`);
    assert.equal(shown(rig), MOON);
});

// The picture comes after the reply that made the dossier. On the real host, a `+ npc` line's dossier (Moonlily of the shipped Arsveil-Type0, not yet met) reaches NPC
// State's cache only after the host's turn and head events, which ask for the pictures at once: the picture step is asked again when the cache holds her. Once, fill-only;
// a swipe and a delete take it back with the reply, a rebuild and a reload agree, a chat saved without it gets it on opening, a removed one stays removed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePack } from '../../packs/validate.js';
import { createPortraitMisses } from '../../modules/people/runtime/cast-portrait-misses.js';
import { markCastPortraitRemoved, normalizeCast } from '../../modules/people/dossier/cast-dossier.js';
import { portraitFileRecordFor } from '../../modules/people/portrait/portrait-file.js';
import { peopleRig } from './helpers/people-rig.js';

globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the runtime part's imports load
const { createCastSyncPart } = await import('../../modules/people/runtime/runtime-cast-sync.js');
const { createHostedPart } = await import('../../modules/people/runtime/runtime-hosted.js');

const root = new URL('../../examples/packs/arsveil-type0/', import.meta.url);
const ENTRY = validatePack(readFileSync(new URL('pack.json', root), 'utf8')).pack.content.cast.find(person => person.id === 'moonlily');
const bytesOf = file => new Uint8Array(readFileSync(new URL(`portraits/${file}`, root)));
const OWN = portraitFileRecordFor(bytesOf('moonlily.webp'), 'image/webp').path;
const PERSON = { key: 'arsveil-type0:moonlily', pack: 'arsveil-type0', id: 'moonlily', name: ENTRY.name, aliases: ENTRY.aliases ?? [], met: null, alive: true, entry: ENTRY };
// Story Director's answer for someone not yet met: only a question by the exact name finds them.
const castAnswer = named => (named === ENTRY.name ? [structuredClone(PERSON)] : []);
const DIRECTOR = { id: 'zz-cast', name: 'Cast (stand-in)', version: '0.0.0-test', domains: {}, commands: {}, queries: { 'director.cast': (_state, args) => castAnswer(args?.named) } };
const LINE = `+ npc ${ENTRY.name} | lamp fairy | silver wings`;
const settle = () => new Promise(resolve => setTimeout(resolve, 120));

// A rig whose adapter asks the real picture step, as the page's does. `asked`: how often the step was asked, the files read from the pack and the uploads.
async function begin(t, { pictures = true } = {}) {
    const asked = { syncs: 0, reads: [], uploads: 0, pictures };
    const files = new Set();
    t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
        if (url === '/api/files/verify') return { ok: true, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, files.has(path)])) };
        if (url === '/api/files/upload') { asked.uploads += 1; files.add(`/user/files/${JSON.parse(options.body).name}`); return { ok: true, json: async () => ({}) }; }
        const file = /^\/pack\/(.+)$/.exec(url)?.[1];
        if (!file) throw new Error(`unexpected ${url}`);
        asked.reads.push(file);
        return { ok: true, blob: async () => new Blob([bytesOf(file)], { type: 'image/webp' }) };
    });
    globalThis.FileReader ??= class { readAsDataURL(blob) { void blob.arrayBuffer().then(buffer => { this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`; this.onload(); }); } };
    const box = { rig: null };
    const meters = { castMade: () => ({}), packNames: () => ({ 'arsveil-type0': 'Arsveil-Type0' }), castAnswer, packPortraitUrl: (_pack, file) => (asked.pictures ? `/pack/${file}` : null) };
    const part = createCastSyncPart({ castPortraitMisses: createPortraitMisses() }, {
        castList: () => normalizeCast([]), chatHeadMark: () => box.rig.host.head(), chatHeadUnchanged: () => true, chatHydrationStatus: () => 'ready', noteChatLineage() {}, ensureFreshMutationBoundary: async () => true,
        getChatKey: () => box.rig?.live.chatKey, getChatState: () => box.rig.live.state, latestMessageId: () => box.rig.host.store.headIndex(), persistCritical: () => { void box.rig.publish(() => {}); }, renderDossier() {},
        requestHeaders: () => ({}), setChatState: (_key, state) => { box.rig.live.state = state; }, adapterMeters: () => meters, updateInjection() {},
    });
    const castSync = () => { asked.syncs += 1; return part.castSync(); };
    box.rig = await peopleRig(t, { linesMode: true, modules: [DIRECTOR], castSync, castPortraitDue: () => Boolean(box.rig) && part.castPortraitDue() });
    return { box, asked };
}
const say = async (box, ...lines) => { await box.rig.host.send('And then?', `The story goes on.${lines.length ? `\n\n<Changes>\n${lines.join('\n')}\n</Changes>` : ''}`); await settle(); };
const stored = box => Object.values(box.rig.host.head().domains.people?.npcs ?? {}).find(person => person.name === ENTRY.name);
const picture = box => stored(box)?.portrait?.path ?? null;
const rebuilt = (box, why) => { const live = JSON.stringify(box.rig.host.head().domains); box.rig.host.store.rebuild(); assert.equal(JSON.stringify(box.rig.host.head().domains), live, why); };

test('the reply that makes the dossier gives it the pack picture, once; a later reply asks for nothing', async t => {
    const { box, asked } = await begin(t);
    await say(box);
    assert.deepEqual([asked.reads, asked.uploads], [[], 0], 'nobody yet, nothing asked');
    await say(box, LINE);
    assert.equal(stored(box)?.castFrom?.key, PERSON.key, 'made from the pack');
    assert.equal(picture(box), OWN, 'with no other reply');
    assert.deepEqual([asked.reads, asked.uploads], [['moonlily.webp', 'moonlily-moon.webp'], 2], 'each picture is read and filed once');
    rebuilt(box, 'rebuild equals live');
    const before = { ...asked, reads: [...asked.reads] };
    await say(box);
    await say(box, `~ npc ${ENTRY.name} | goal: find the lost shaft`);
    assert.equal(picture(box), OWN);
    assert.deepEqual([asked.reads, asked.uploads], [before.reads, before.uploads], 'nothing is read or filed again');
    rebuilt(box, 'and after two more replies');
});

test('a swipe and a delete take the picture back with the reply; a swipe back has it without asking', async t => {
    const { box, asked } = await begin(t);
    await say(box);
    await say(box, LINE);
    assert.equal(picture(box), OWN);
    const uploads = asked.uploads;
    await box.rig.host.swipe('Another way.'); await settle();
    assert.equal(stored(box), undefined, 'the other swipe never had her');
    await box.rig.host.st.swipeTo(box.rig.host.ctx.chat.length - 1, 0); await settle();
    assert.equal(picture(box), OWN);
    assert.equal(asked.uploads, uploads);
    await box.rig.host.st.deleteMessage(box.rig.host.ctx.chat.length - 1); await settle();
    assert.equal(stored(box), undefined, 'the reply is gone, and she and her picture with it');
    rebuilt(box, 'rebuild equals live');
});

test('a chat saved without the picture gets it when it is opened', async t => {
    const { box, asked } = await begin(t, { pictures: false });
    await say(box, LINE);
    await say(box);
    assert.equal(stored(box)?.castFrom?.key, PERSON.key);
    assert.equal(picture(box), null, 'the pack had no pictures');
    asked.pictures = true;
    box.rig = await box.rig.reload(); await settle();
    assert.equal(picture(box), OWN);
    rebuilt(box, 'rebuild equals live');
});

test('a picture the reader removed is not put back, whatever the next replies write about the person', async t => {
    const { box, asked } = await begin(t);
    await say(box, LINE);
    assert.equal(picture(box), OWN);
    const reads = asked.reads.length;
    await box.rig.publish(state => { state.npcs = state.npcs.map(npc => (npc.name === ENTRY.name ? { ...markCastPortraitRemoved(npc), portrait: {} } : npc)); });
    await say(box, `~ npc ${ENTRY.name} | goal: find the lost shaft`);
    await say(box);
    assert.equal(picture(box), null);
    assert.equal(asked.reads.length, reads);
});

test('a reply SillyTavern numbers (swipe 0) while the picture is read is still the same reply; another swipe or message is not', () => {
    const before = globalThis.__npcMock.context;
    const message = { mes: 'She rises from the shaft.', is_user: false };
    const chat = [{ mes: 'Hi', is_user: true }, message];
    globalThis.__npcMock.context = { ...before, chat };
    try {
        const { chatHeadMark, chatHeadUnchanged } = createHostedPart({}, {});
        const mark = chatHeadMark();
        message.swipe_id = 0;
        assert.equal(chatHeadUnchanged(mark), true);
        message.swipe_id = 1;
        assert.equal(chatHeadUnchanged(mark), false);
        message.swipe_id = 0;
        chat[1] = { ...message };
        assert.equal(chatHeadUnchanged(mark), false);
    } finally { globalThis.__npcMock.context = before; }
});

// A main portrait the reader uploads or generates whose picture is over the portrait file limit, on the real host: it is made to fit, filed as any other, and the
// People list and the dossier show it after a reply, a swipe, a reload and in a branch; the size goes down in small steps. One already in the dossier is not touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PORTRAIT_FILE_MAX_BYTES } from '../../modules/people/portrait/portrait-file-parts/data-url.js';
import { portraitFileRecordFor } from '../../modules/people/portrait/portrait-file.js';
import { peopleRig } from './helpers/people-rig.js';

globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the runtime part's imports load
const { createMutationsPart } = await import('../../modules/people/runtime/runtime-mutations.js');
const { compressPortrait } = await import('../../modules/people/runtime/picked-portrait.js');

const settle = () => new Promise(resolve => setTimeout(resolve, 40));

// A browser that can read and draw a `width` x `height` picture, whose encoded size is `weight` bytes a pixel at quality 1.
function browser(t, { width, height, weight, webp = true }) {
    const drawn = [];
    const was = { document: globalThis.document, Image: globalThis.Image, FileReader: globalThis.FileReader };
    globalThis.FileReader = class { readAsDataURL() { queueMicrotask(() => { this.result = 'data:image/png;base64,AAAA'; this.onload(); }); } };
    globalThis.Image = class { width = width; height = height; set src(_value) { queueMicrotask(() => this.onload()); } };
    globalThis.document = { ...was.document, createElement: () => ({ getContext: () => ({ drawImage() {} }), toDataURL(type, quality) { drawn.push([this.width, this.height, quality]); return `data:${webp ? type : type.replace('webp', 'png')};base64,${'A'.repeat(4 * Math.ceil(this.width * this.height * quality * weight / 3))}`; } }) };
    t.after(() => Object.assign(globalThis, was));
    return drawn;
}
function reader(t, rig) {
    const files = new Map();
    const server = { refuses: false };
    t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
        if (url === '/api/files/verify') return { ok: true, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, files.has(path)])) };
        if (url === '/api/files/upload' && server.refuses) return { ok: false };
        if (url === '/api/files/upload') { const { name, data } = JSON.parse(options.body); files.set(`/user/files/${name}`, data.length * 3 / 4); return { ok: true, json: async () => ({}) }; }
        throw new Error(`unexpected ${url}`);
    });
    const key = rig.live.chatKey;
    const part = createMutationsPart({ hydratedStateMeta: new Map(), stateVersions: new Map(), portraitActions: new Map() }, {
        getChatKey: () => key, getChatState: () => rig.live.state, ensureFreshMutationBoundary: async () => true, ensureHydratedStateFresh: async () => true, hydratedRevision: () => 0,
        ownershipEpoch: () => 0, ownershipEpochCurrent: () => true, requireReadyChatMutation: () => true, persistCritical() {}, renderDossier() {}, recordFreshnessEvent() {}, requestHeaders: () => ({}),
    });
    const set = async extra => { const ok = await part.setNpcPortrait('npc_mira', { name: 'mira.png', type: 'image/png', size: 5_000_000 }, { chatKey: key, ...extra }); await rig.publish(() => {}); return ok; };
    return { files, set, server };
}
const shown = rig => {
    const list = rig.host.sdk.query('people.list', {}).find(person => person.name === 'MIRA')?.portrait ?? null;
    assert.equal(rig.host.sdk.query('people.dossier', { name: 'MIRA' })?.portrait ?? null, list, 'the dossier and the People list show the same');
    return list;
};
const pick = { name: 'mira.png', type: 'image/png', size: 5_000_000 };


test('an uploaded and a generated portrait over the limit are filed and stay through a reply, a swipe, a reload and a branch', async t => {
    for (const generatedFrom of ['', '/user/images/mira.png']) {
        const rig = await peopleRig(t);
        await rig.reply('Mira waits.');
        browser(t, { width: 1080, height: 1920, weight: 0.55 });   // at 864 x 1536 and quality 0.88 about 640 KB
        const { files, set } = reader(t, rig);
        assert.equal(await set({ generatedFrom }), true);
        const [[path, bytes]] = files;
        assert.ok(bytes <= PORTRAIT_FILE_MAX_BYTES);
        assert.equal(shown(rig), path);
        const kept = rig.live.state.npcs.find(npc => npc.name === 'MIRA').portrait;
        assert.deepEqual([kept.dataUrl, kept.sourceName, kept.generatedFrom ?? ''], [undefined, 'mira.png', generatedFrom]);
        assert.ok(kept.width >= 675 && kept.width < 864);
        assert.equal(Math.round(kept.width * 1920 / 1080), kept.height);
        assert.equal(JSON.stringify([rig.host.ctx.chat, rig.host.ctx.chatMetadata]).includes('base64,'), false, 'no picture in the chat file');
        await rig.host.send('And then?', 'She nods.');
        await settle(); await rig.settle();
        assert.equal(shown(rig), path, 'a reply');
        await rig.host.swipe('She frowns.');
        await settle(); await rig.settle();
        assert.equal(shown(rig), path, 'a swipe');
        await rig.host.ctx.saveChat();
        const again = await rig.reload();
        await again.settle();
        assert.equal(shown(again), path, 'a reload');
        await again.host.ctx.branchChat(again.host.store.headIndex());
        await settle();
        assert.equal(shown(again), path, 'a branch');
        assert.equal(files.size, 1);
    }
});

test('a picture that fits is kept as before: full size, the first quality; a portrait already stored is not drawn again', async t => {
    const drawn = browser(t, { width: 1080, height: 1920, weight: 0.2 });
    const picked = await compressPortrait(pick);
    assert.deepEqual([picked.width, picked.height, picked.mime, drawn], [864, 1536, 'image/webp', [[864, 1536, 0.88]]]);
    const rig = await peopleRig(t);
    const old = { ...portraitFileRecordFor(Uint8Array.from([1, 2, 3]), 'image/webp'), sourceName: 'old.webp' };
    await rig.reply('Mira waits.', state => { state.npcs.find(npc => npc.id === 'npc_mira').portrait = old; });
    const { files } = reader(t, rig);
    await rig.host.send('And then?', 'She nods.');
    await settle(); await rig.settle();
    assert.deepEqual([shown(rig), files.size, drawn.length], [old.path, 0, 1]);
});

test('quality gives way a little first, then the size in small steps; under 675 pixels wide only when nothing else fits', async t => {
    const run = async options => { const drawn = browser(t, options); const picked = await compressPortrait(pick); return { picked, drawn, widths: [...new Set(drawn.map(([width]) => width))] }; };
    const little = await run({ width: 864, height: 1536, weight: 0.28 });
    assert.deepEqual([little.widths, little.drawn.at(-1)[2]], [[864], 0.8], 'a lower quality was enough');
    const more = await run({ width: 864, height: 1536, weight: 0.43 });
    assert.deepEqual(more.widths, [864, 795, 731]);
    const floor = await run({ width: 864, height: 1536, weight: 0.72 });
    assert.deepEqual([floor.widths.at(-1), floor.picked.width, floor.drawn.at(-1)[2] < 0.74], [675, 675, true], 'at 675 the quality goes down before the size');
    const under = await run({ width: 864, height: 1536, weight: 1.2 });
    assert.ok(under.picked.width < 675 && under.drawn.some(([width, , quality]) => width === 675 && quality === 0.5), 'only then smaller');
    const jpeg = await run({ width: 864, height: 1536, weight: 0.43, webp: false });
    assert.deepEqual([jpeg.picked.mime, jpeg.picked.width], ['image/jpeg', 731], 'a browser that writes no WebP');
    const narrow = await run({ width: 500, height: 900, weight: 0.5 });
    assert.equal(narrow.picked.width, 500, 'a small picture is never made larger');
    for (const { picked } of [little, more, floor, under, jpeg, narrow]) assert.ok(picked.dataUrl.length * 3 / 4 <= PORTRAIT_FILE_MAX_BYTES + 40);
});

test('a server that refuses the picture leaves the saved portrait alone, now and after a reload, and says so', async t => {
    const rig = await peopleRig(t);
    await rig.reply('Mira waits.');
    browser(t, { width: 1080, height: 1920, weight: 0.2 });
    const { files, set, server } = reader(t, rig);
    assert.equal(await set(), true);
    const path = shown(rig);
    server.refuses = true;
    globalThis.document.createElement = () => ({ getContext: () => ({ drawImage() {} }), toDataURL: type => `data:${type};base64,${'B'.repeat(400)}` });   // another picture
    await assert.rejects(set(), /could not be saved/);
    assert.deepEqual([shown(rig), files.size], [path, 1]);
    await rig.host.send('And then?', 'She nods.');
    await settle(); await rig.settle();
    await rig.host.ctx.saveChat();
    const again = await rig.reload();
    await again.settle();
    assert.equal(shown(again), path);
});

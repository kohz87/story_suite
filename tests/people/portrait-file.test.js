import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildInjection, buildScannerPrompt, createNpcRecord, mergeScanResult } from '../../modules/people/core/core.js';
import { decodeNpcStateBundle, encodeNpcStateBundle, mergeImportedDossierState } from '../../modules/people/bundle/bundle.js';
import { decodeStateFilePayload, encodeStateFilePayload, readPortraitFileDataUrl, savePortraitFile, verifyPortraitFiles } from '../../modules/people/storage/storage.js';
import {
    PORTRAIT_FILE_PREFIX, isPortraitFileRecord, markPortraitFileMissing, markPortraitFilePresent, parseImageDataUrl,
    portraitFileName, portraitHasImage, portraitSrc, sha256Hex,
} from '../../modules/people/portrait/portrait-file.js';
import { portraitUrl } from '../../modules/people/storysuite-v2.js';

// The cast portraits as user files (src/portrait-file.js, storage.js): one content-named file per picture, written only when absent, with
// the dossier keeping only { path, type, hash, … }. Chats that hold the picture itself in the dossier (dataUrl) are read as before.

const HEADERS = { 'Content-Type': 'application/json', 'X-CSRF-Token': 't' };
// A real (1x1) PNG and a second picture.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const WEBP = `data:image/webp;base64,${Buffer.from('RIFF....WEBPVP8 pretend image bytes').toString('base64')}`;
const bytesOf = dataUrl => Buffer.from(dataUrl.split(',')[1], 'base64');
const hashOf = dataUrl => createHash('sha256').update(bytesOf(dataUrl)).digest('hex');

/** SillyTavern's file routes: upload (binary-true), verify, and a GET of what is stored. `routes` switches parts off. */
function server({ verify = true, upload = true } = {}) {
    const files = new Map();
    const calls = [];
    const fetchFn = async (url, options = {}) => {
        calls.push({ url, method: options.method ?? 'GET' });
        if (url === '/api/files/verify') {
            if (!verify) return { ok: false, status: 404, json: async () => ({}) };
            const { urls } = JSON.parse(options.body);
            return { ok: true, status: 200, json: async () => Object.fromEntries(urls.map(path => [path, files.has(path)])) };
        }
        if (url === '/api/files/upload') {
            if (!upload) return { ok: false, status: 500, text: async () => '' };
            const { name, data } = JSON.parse(options.body);
            files.set(`/user/files/${name}`, Buffer.from(data, 'base64'));
            return { ok: true, status: 200, json: async () => ({ path: `/user/files/${name}` }) };
        }
        if (files.has(url)) {
            const bytes = files.get(url);
            return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
        }
        return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    };
    return { files, calls, fetchFn, gets: () => calls.filter(call => call.method === 'GET'), uploads: () => calls.filter(call => call.url === '/api/files/upload') };
}

const castNpc = (name, record, extra = {}) => ({ ...createNpcRecord(name), portrait: record, ...extra });
async function fileRecord(dataUrl = PNG, s = server()) {
    const record = await savePortraitFile(dataUrl, { fetchFn: s.fetchFn, headers: HEADERS });
    assert.ok(record, 'the picture was saved');
    return { record, s };
}

// What a dossier shows (the old panel's rule; B4-5 removed the panel): the main portrait's source, else the chat's stored asset.
const shownPortrait = (npc, assets = {}) => String(portraitSrc(npc?.portrait) || portraitSrc(assets?.[npc?.id]) || '').trim();

test('the picture is named by its content: the hash is the platform\'s SHA-256, and a path that is not the record\'s own is never trusted', async () => {
    const bytes = new Uint8Array(1000).map((_, i) => (i * 7) % 256);
    assert.equal(sha256Hex(bytes), createHash('sha256').update(bytes).digest('hex'));
    const { record } = await fileRecord();
    assert.equal(record.hash, hashOf(PNG));
    assert.equal(record.type, 'image/png');
    assert.equal(record.path, `/user/files/${PORTRAIT_FILE_PREFIX}${record.hash.slice(0, 40)}.png`);
    assert.equal(portraitFileName(record.hash, 'image/webp'), `${PORTRAIT_FILE_PREFIX}${record.hash.slice(0, 40)}.webp`);
    assert.equal(portraitFileName(record.hash, 'image/svg+xml'), '', 'only raster types are stored');
    assert.equal(isPortraitFileRecord(record), true);
    for (const forged of [{ ...record, path: '/user/files/other.png' }, { ...record, path: 'https://example.com/x.png' }, { ...record, hash: 'a'.repeat(64) }, { ...record, type: 'image/svg+xml' }, { path: record.path }]) {
        assert.equal(isPortraitFileRecord(forged), false, JSON.stringify(forged).slice(0, 80));
        assert.equal(portraitSrc(forged), '');
    }
    assert.equal(parseImageDataUrl('data:image/svg+xml;base64,AAAA'), null);
    assert.equal(parseImageDataUrl(`data:image/png;base64,${Buffer.alloc(400 * 1024).toString('base64')}`), null, 'too big');
});

test('a picture is written once, only when absent, and asking never makes a 404: a file that is there is not written again', async () => {
    const s = server();
    const first = await savePortraitFile(PNG, { fetchFn: s.fetchFn, headers: HEADERS });
    assert.equal(s.calls[0].url, '/api/files/verify', 'asked first');
    assert.deepEqual(s.gets(), [], 'nothing was fetched that is not there');
    assert.equal(s.uploads().length, 1);
    assert.deepEqual(s.files.get(first.path), bytesOf(PNG), 'the file holds the picture\'s own bytes');
    const again = await savePortraitFile(PNG, { fetchFn: s.fetchFn, headers: HEADERS });
    assert.deepEqual(again, first, 'the same picture, the same record');
    assert.equal(s.uploads().length, 1, 'present: not written again');
    const other = await savePortraitFile(WEBP, { fetchFn: s.fetchFn, headers: HEADERS });
    assert.notEqual(other.path, first.path);
    assert.equal(s.uploads().length, 2);
    assert.equal(s.gets().length, 0);
});

test('a server that cannot say still saves the picture, and a failed write or a picture that is not stored leaves the caller its own copy', async () => {
    const odd = server({ verify: false });
    const record = await savePortraitFile(PNG, { fetchFn: odd.fetchFn, headers: HEADERS });
    assert.ok(record);
    assert.equal(odd.uploads().length, 1);
    assert.deepEqual(odd.gets(), [], 'still no read of a file that may not be there');
    const broken = server({ upload: false });
    assert.equal(await savePortraitFile(PNG, { fetchFn: broken.fetchFn, headers: HEADERS }), null, 'the write failed: null, so the caller keeps the data URL as before');
    const none = server();
    assert.equal(await savePortraitFile('data:image/svg+xml;base64,AAAA', { fetchFn: none.fetchFn, headers: HEADERS }), null);
    assert.equal(await savePortraitFile(PNG, { fetchFn: async () => { throw new Error('offline'); }, headers: HEADERS }), null);
    assert.deepEqual(none.calls, [], 'nothing is asked for a picture that is not stored');
});

test('a portrait file that is gone shows the normal no-portrait look: the dossier\'s source and the hosted portrait query; one that is back shows again', async () => {
    const { record, s } = await fileRecord();
    const npc = castNpc('Fenna', record);
    assert.equal(shownPortrait(npc), record.path, 'the dossier shows the file');
    assert.equal(portraitUrl(npc), record.path, 'and so does the hosted portrait query');
    s.files.delete(record.path);
    assert.equal(await verifyPortraitFiles([npc.portrait], { fetchFn: s.fetchFn, headers: HEADERS }), 1, 'one file gone, said in one request');
    assert.equal(s.calls.filter(call => call.url === '/api/files/verify').length, 2, 'save asked once, the check once');
    assert.deepEqual(s.gets(), [], 'no fetch of the missing file: no 404');
    assert.equal(shownPortrait(npc), '');
    assert.equal(portraitUrl(npc), null);
    assert.equal(portraitHasImage(npc.portrait), true, 'it is still the person\'s portrait record; nothing is deleted from the state');
    markPortraitFilePresent(record.path);
    assert.equal(shownPortrait(npc), record.path, 'the file came back');
});

test('a file the picture fails to load from is remembered as gone', () => {
    const npc = castNpc('Brecht', { path: `/user/files/${PORTRAIT_FILE_PREFIX}${hashOf(PNG).slice(0, 40)}.png`, type: 'image/png', hash: hashOf(PNG) });
    assert.equal(shownPortrait(npc), npc.portrait.path);
    markPortraitFileMissing(npc.portrait.path);
    assert.equal(shownPortrait(npc), '');
    markPortraitFilePresent(npc.portrait.path);
});

test('records that hold the picture (an upload, a chat made before) are read exactly as before, beside the file form', () => {
    const old = castNpc('Mira', { dataUrl: PNG, mime: 'image/png', sourceName: 'mira.png', updatedAt: 1 });
    assert.equal(portraitSrc(old.portrait), PNG);
    assert.equal(shownPortrait(old), PNG);
    assert.equal(portraitUrl(old), PNG);
    assert.equal(portraitHasImage(old.portrait), true);
    const assetOnly = createNpcRecord('Tom');
    assert.equal(shownPortrait(assetOnly, { [assetOnly.id]: { dataUrl: WEBP } }), WEBP, 'an asset copy still shows for a record without its picture');
    assert.equal(portraitUrl({ portrait: { url: '/user/images/Mira.png' } }), '/user/images/Mira.png');
    assert.equal(portraitSrc(null), '');
});

test('a readback of the file gives the picture as a data URL; a gone file or other bytes give nothing', async () => {
    const { record, s } = await fileRecord(WEBP);
    assert.equal(await readPortraitFileDataUrl(record, { fetchFn: s.fetchFn }), WEBP);
    s.files.set(record.path, Buffer.from('not the picture'));
    assert.equal(await readPortraitFileDataUrl(record, { fetchFn: s.fetchFn }), null, 'bytes that are not the record\'s hash are not handed out');
    s.files.delete(record.path);
    assert.equal(await readPortraitFileDataUrl(record, { fetchFn: s.fetchFn }), null);
    assert.equal(await readPortraitFileDataUrl({ path: '/etc/passwd', type: 'image/png', hash: 'x' }, { fetchFn: s.fetchFn }), null);
});

test('the chat\'s saved state: a file-form portrait is a few hundred bytes with no second copy; an older dataUrl chat is saved exactly as before', async () => {
    const big = `data:image/webp;base64,${Buffer.alloc(150 * 1024, 7).toString('base64')}`;
    const { record } = await fileRecord(PNG);
    const filed = { ...createNpcRecord('Fenna'), portrait: { ...record, sourceName: 'fenna.webp', updatedAt: 5, appearanceFingerprint: 'a2:x' } };
    const text = encodeStateFilePayload('chat:a.png:one', { npcs: [filed], portraitAssets: {} }, 'test');
    assert.ok(!text.includes('data:image'), 'no picture in the saved state');
    const back = decodeStateFilePayload(text);
    assert.deepEqual(back.state.npcs[0].portrait, filed.portrait, 'the record comes back as it was saved');
    assert.deepEqual(back.state.portraitAssets, {}, 'and no second copy is kept in portraitAssets');
    // An older chat: the picture is in the dossier and its asset copy; the file keeps the one copy (portraitAssets) as it always did.
    const old = { ...createNpcRecord('Mira'), portrait: { dataUrl: big, mime: 'image/webp' } };
    const oldText = encodeStateFilePayload('chat:a.png:two', { npcs: [old], portraitAssets: { [old.id]: old.portrait } }, 'test');
    const oldBack = decodeStateFilePayload(oldText);
    assert.equal(oldBack.state.portraitAssets[old.id].dataUrl, big, 'the older form is saved and read as before');
    assert.equal(oldBack.state.npcs[0].portrait, null, 'as before: the picture is held once in the file, by portraitAssets');
    assert.ok(oldText.length > 150 * 1024, 'the older form is as big as it was; nothing is rewritten to migrate it');
    assert.ok(text.length < 20 * 1024, `the file form is small (${text.length} bytes for a dossier)`);
    // Both forms in one chat.
    const both = encodeStateFilePayload('chat:a.png:three', { npcs: [filed, old], portraitAssets: { [old.id]: old.portrait } }, 'test');
    const bothBack = decodeStateFilePayload(both).state;
    assert.equal(bothBack.npcs.find(npc => npc.name === 'Fenna').portrait.path, record.path);
    assert.equal(bothBack.portraitAssets[old.id].dataUrl, big);
    assert.equal(Object.keys(bothBack.portraitAssets).length, 1);
});

const baseState = () => ({ npcs: [], dismissed: [], lineage: [], turn: 0, assistantSinceScan: 0, lastScanAt: 0, lastScannedMessageId: null, scanCount: 0 });

test('export and import: a bundle carries the picture (inlined at export, with its hash as the mark) and the import side can make the file again', async () => {
    const { record, s } = await fileRecord(WEBP);
    // What index.js does at export: the picture read from the file takes the place of the record, keeping hash and type.
    const dataUrl = await readPortraitFileDataUrl(record, { fetchFn: s.fetchFn });
    const { path, ...rest } = record;
    const inlined = castNpc('Fenna', { ...rest, dataUrl, mime: record.type, sourceName: 'fenna.webp' });
    const bytes = encodeNpcStateBundle({ npcs: [inlined] }, { appVersion: 'test', chatKey: 'chat:a.png:one' });
    const decoded = decodeNpcStateBundle(bytes);
    const carried = decoded.state.npcs[0].portrait;
    assert.equal(carried.dataUrl, WEBP, 'the bundle carries the picture');
    assert.equal(carried.hash, record.hash, 'with the mark that it was a file');
    assert.equal(carried.path, undefined);
    // The import side writes the file when it is absent and keeps only the record (the same as index.js importBundleBytes).
    const target = server();
    const again = await savePortraitFile(carried.dataUrl, { fetchFn: target.fetchFn, headers: HEADERS });
    assert.equal(again.path, record.path, 'the same content gives the same file');
    assert.equal(target.uploads().length, 1);
    const merged = mergeImportedDossierState({ npcs: [], dismissed: [] }, { npcs: [{ ...decoded.state.npcs[0], portrait: { ...again, sourceName: 'fenna.webp' } }], dismissed: [] }, { maxNpcs: 40 });
    assert.equal(merged.npcs[0].portrait.path, record.path, 'the imported dossier keeps its file-form portrait');
    // Merged into a dossier that has none, and over one that has another.
    const existing = createNpcRecord('Fenna');
    const intoPlain = mergeImportedDossierState({ npcs: [existing], dismissed: [] }, { npcs: [{ ...existing, portrait: structuredClone(again) }], dismissed: [] }, { maxNpcs: 40 });
    assert.equal(intoPlain.npcs[0].portrait.path, record.path, 'a file-form portrait is an image like any other when dossiers merge');
});

test('an imported picture that could not be filed never takes the place of a portrait kept as a file', async t => {
    globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the import's storage loads
    const { portraitFilesFromBundle } = await import('../../modules/people/runtime/bundle-portraits.js');
    t.mock.method(globalThis, 'fetch', async url => (url === '/api/files/verify' ? { ok: true, json: async () => ({}) } : { ok: false, status: 500 }));   // the server refuses every file
    const { record } = await fileRecord(WEBP);
    const kept = castNpc('Fenna', { ...record, sourceName: 'fenna.webp' });
    const marks = { type: 'image/png', hash: hashOf(PNG) };
    const picture = extra => ({ dataUrl: PNG, mime: 'image/png', sourceName: 'other.png', ...extra });
    const carried = async extra => portraitFilesFromBundle(decodeNpcStateBundle(encodeNpcStateBundle({ npcs: [{ ...kept, portrait: picture(extra) }] }, { chatKey: 'chat:b' })).state, HEADERS);
    for (const [what, extra] of [['an older bundle: no hash and type', {}], ['a file the server refuses', marks]]) {
        const incoming = await carried(extra);
        assert.equal(incoming.npcs[0].portrait.dataUrl, PNG, `${what}: it stays image data`);
        assert.deepEqual(mergeImportedDossierState({ npcs: [kept] }, incoming).npcs[0].portrait, kept.portrait, what);
        for (const portrait of [null, picture({ dataUrl: WEBP })]) assert.equal(mergeImportedDossierState({ npcs: [{ ...kept, portrait }] }, incoming).npcs[0].portrait.dataUrl, PNG, `${what}: over no file it comes as before`);
    }
    const filed = { path: `/user/files/${PORTRAIT_FILE_PREFIX}${hashOf(PNG).slice(0, 40)}.png`, ...marks };
    assert.equal(mergeImportedDossierState({ npcs: [kept] }, { npcs: [{ ...kept, portrait: filed }] }).npcs[0].portrait.path, filed.path, 'one that was filed replaces it');
});

test('what is sent to the model never carries a portrait: not the path, not the hash, not a data URL', async () => {
    const { record } = await fileRecord();
    const npc = { ...castNpc('Fenna', structuredClone(record), { present: true, role: 'ferrywoman', speech: 'Plain, quick.' }) };
    npc.relationship = { ...npc.relationship, trust: 30 };
    const injection = buildInjection([npc], 'Fenna coils the rope at the ferry.', 3, 3);
    assert.match(injection, /Fenna/, 'she is in the dossier text');
    const prompt = buildScannerPrompt({ transcript: 'Fenna coils the rope at the ferry.', existingNpcs: [npc] });
    for (const text of [injection, prompt]) {
        assert.doesNotMatch(text, /ppl-portrait|\/user\/files|data:image|portrait/i);
        assert.ok(!text.includes(record.hash));
    }
    const withPicture = { ...npc, portrait: { dataUrl: PNG, mime: 'image/png' } };
    assert.ok(!buildInjection([withPicture], 'Fenna coils the rope.', 3, 3).includes('data:image'), 'and as before for the older form');
});

test('a cast dossier made with a file-form portrait carries the record, and one made with the picture (the file could not be written) carries that', async () => {
    const { record } = await fileRecord();
    const { applyCastEntry } = await import('../../modules/people/dossier/cast-dossier.js');
    const person = { key: 'p:t', pack: 'p', id: 't', name: 'Tom', entry: { aliases: [], fields: {}, meters: { values: {} }, secrets: [], stages: [], start: {}, about: 'a' } };
    assert.equal(applyCastEntry(createNpcRecord('Tom'), person, { portrait: structuredClone(record) }).portrait.path, record.path);
    assert.equal(applyCastEntry(createNpcRecord('Tom'), person, { portrait: { dataUrl: PNG, mime: 'image/png' } }).portrait.dataUrl, PNG);
    assert.equal(applyCastEntry(createNpcRecord('Tom'), person, { portrait: null }).portrait, null);
});

test('a scan or a Refresh that updates a dossier keeps its file-form portrait as it keeps any other', async () => {
    const { record } = await fileRecord();
    const fenna = { ...createNpcRecord('Fenna'), portrait: { ...record, sourceName: 'fenna.webp', appearanceFingerprint: 'a2:x' }, role: 'ferrywoman', present: true };
    const state = { ...baseState(), npcs: [fenna], turn: 3 };
    const out = mergeScanResult(state, { npcs: [{ id: fenna.id, name: 'Fenna', present: true, role: 'ferry captain', mood: 'wary' }] }, { turn: 4, maxNpcs: 10 });
    const after = out.state.npcs.find(npc => npc.id === fenna.id);
    assert.deepEqual(after.portrait, fenna.portrait, 'the record is untouched by the scan');
    assert.equal(out.state.portraitAssets === undefined || Object.keys(out.state.portraitAssets).length === 0, true, 'and no second copy is made');
});

test('a failed image load alone does not blank a cast portrait; a file known gone lets cast sync refill it, a present one does not', async () => {
    const { castPortraitWanted } = await import('../../modules/people/dossier/cast-dossier.js');
    const { portraitFileKnownGone } = await import('../../modules/people/portrait/portrait-file.js');
    const record = { path: `/user/files/${PORTRAIT_FILE_PREFIX}${hashOf(PNG).slice(0, 40)}.png`, type: 'image/png', hash: hashOf(PNG) };
    const npc = castNpc('Brecht', record, { castFrom: { key: 'pack:brecht' } });
    assert.equal(portraitSrc(npc.portrait), record.path, 'nothing marks it missing without a fresh check');
    assert.equal(castPortraitWanted(npc), false);
    markPortraitFileMissing(record.path); // what index.js does only after dataFileExists said false
    assert.equal(portraitFileKnownGone(npc.portrait), true);
    assert.equal(castPortraitWanted(npc), true, 'a known-missing file is refilled by cast sync');
    assert.equal(castPortraitWanted({ ...npc, castFrom: { key: 'pack:brecht', portraitRemoved: true } }), false, 'a portrait the reader removed stays removed');
    markPortraitFilePresent(record.path);
    assert.equal(castPortraitWanted(npc), false);
});

import test from 'node:test';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Story Suite v2 with the real runtime: the established synthetic host (runtime-smoke.mjs) loads
// Delta beside a fake Story Block v2 global. Delta registers with it, offers none of v1's tabs or
// registry announcement, answers npc.portrait from its own stored images, and gives v1 everything
// back when the v2 host goes away.

const TRY_MARKER = '\ntry {\n    await import(pathToFileURL(path.join(extRoot, \'index.js\'))';

function runHostScenario(name, prelude, scenario) {
    let source = fs.readFileSync(new URL('./runtime-smoke.mjs', import.meta.url), 'utf8');
    source = source.replace('const here = path.dirname(fileURLToPath(import.meta.url));', `const here = ${JSON.stringify(fileURLToPath(new URL('.', import.meta.url)))};`);
    const cut = source.indexOf(TRY_MARKER);
    if (cut < 0) throw new Error('Runtime smoke import marker changed');
    const script = `${source.slice(0, cut)}
globalThis.document.documentElement = { dataset: {} };
globalThis.document.readyState = 'loading';
// index.js imports the adapter from src/ at runtime, as the package ships it.
fs.cpSync(path.join(sourceRoot, 'src'), path.join(extRoot, 'src'), { recursive: true });
mockState.storyBlockTabs = [];
await (${prelude.toString()})();
try {
    await import(pathToFileURL(path.join(extRoot, 'index.js')).href + \`?t=\${Date.now()}\`);
    await sleep(30);
    eventSource.emit('app_ready');
    eventSource.emit('extension_settings_loaded');
    await sleep(30);
    await sleep(30);
    await (${scenario.toString()})();
    console.log('story suite v2 scenario ${name} passed');
} finally {
    for (const handle of pendingHostTimers) nativeClearTimeout(handle);
    pendingHostTimers.clear();
    delete globalThis.__npcMock;
    fs.rmSync(tempRoot, { recursive: true, force: true });
}
`;
    try {
        execFileSync(process.execPath, ['--import', new URL('./active-runtime-test-setup.mjs', import.meta.url).href, '--input-type=module'], {
            input: script, encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'],
        });
    } catch (error) {
        const stderr = String(error.stderr || '');
        const detail = stderr.split('\n').filter(line => /Error|assert|expected|actual/i.test(line)).slice(0, 30).join('\n');
        throw new Error(`scenario ${name} failed:\n${detail || stderr.slice(-4000)}`);
    }
}

test('with a Story Block v2 host, Delta registers through the sdk only, answers npc.portrait, and gives v1 its announcement back when the host leaves', () => {
    runHostScenario('v2-host', async () => {
        // A v2 host that (wrongly) also offers v1's registerTab: Delta must still not use it.
        const sdk = { registered: [], registerModule(def) { sdk.registered.push(def); } };
        mockState.sdk = sdk;
        globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(sdk), sdk, registerTab: tab => mockState.storyBlockTabs.push(tab), unregisterTab() {} };
    }, async () => {
        const api = globalThis.NPCStateDelta;
        const sdk = mockState.sdk;
        assert.ok(await waitFor(() => sdk.registered.length === 1), 'Delta registers with the v2 host');
        const def = sdk.registered[0];
        assert.equal(def.id, 'npc-state-delta');
        assert.deepEqual(Object.keys(def.queries).sort(), ['npc.awayMemory', 'npc.cast', 'npc.castMade', 'npc.catchUp', 'npc.dormantAfter', 'npc.dossier', 'npc.identity', 'npc.known', 'npc.meters', 'npc.next', 'npc.portrait', 'npc.present', 'npc.replySid', 'npc.secrets.open', 'npc.socialModifier']);
        assert.deepEqual(mockState.storyBlockTabs, [], 'no v1 Present NPCs / Dossiers tabs');
        assert.equal(globalThis.document.documentElement.dataset.npcStateDeltaStoryBlock, undefined);
        assert.equal(globalThis.StorySuite, undefined, 'the v1 Story Suite registry is gone: NPC State never creates it');

        // A portrait attached in Delta (the same upload path as the dossier's) is what npc.portrait returns.
        await manualAddNpc('Mira');
        await api.flush();
        const npc = api.getState().npcs.find(item => item.name === 'Mira');
        assert.ok(npc, 'Mira has a dossier');
        assert.equal(def.queries['npc.portrait']({}, { name: 'Mira' }), null, 'no portrait yet');
        const chatKey = api.uiStatus().chatKey;
        const originalCreate = document.createElement;
        const originalReader = globalThis.FileReader;
        const originalImage = globalThis.Image;
        let dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
        globalThis.FileReader = class { readAsDataURL() { queueMicrotask(() => { this.result = dataUrl; this.onload?.(); }); } };
        globalThis.Image = class { width = 32; height = 48; set src(value) { queueMicrotask(() => this.onload?.()); } };
        document.createElement = tag => tag === 'canvas' ? { getContext: () => ({ drawImage() {} }), toDataURL: () => dataUrl } : originalCreate.call(document, tag);
        const file = name => ({ name, type: 'image/png', size: 100 });
        try {
            assert.equal(await api.setPortrait(npc.id, file('mira.png'), { chatKey }), true);
            // A device upload is filed once and the record names the file (so the store and a reload keep it).
            const filed = def.queries['npc.portrait']({}, { name: 'mira' });
            assert.match(filed, /^\/user\/files\/npc-state-delta-portrait-[0-9a-f]{40,64}\.png$/);
            assert.equal(def.queries['npc.portrait']({}, { name: npc.id }), filed);
            // The current form's own image wins, as in the dossier.
            assert.equal(await api.updateAppearance(npc.id, { currentForm: 'Human', formsText: 'Human | Brown hair.\nRaven | Black feathers.' }, { chatKey, lockAppearance: true }), true);
            assert.equal(await api.updateAppearance(npc.id, { currentForm: 'Raven' }, { chatKey, lockAppearance: true }), true);
            dataUrl = 'data:image/png;base64,UmF2ZW4=';
            assert.equal(await api.setPortrait(npc.id, file('raven.png'), { chatKey, form: 'Raven' }), true);
            const raven = def.queries['npc.portrait']({}, { name: 'Mira' });
            assert.match(raven, /^\/user\/files\/npc-state-delta-portrait-[0-9a-f]{40,64}\.png$/, 'filed in the dossier too');
            assert.notEqual(raven, filed);
            assert.deepEqual(api.getState().npcs.find(item => item.id === npc.id).formPortraits.map(row => [row.form, row.path]), [['Raven', raven]]);
            assert.equal(await api.removePortrait(npc.id, { chatKey, form: 'Raven' }), true);
            assert.equal(def.queries['npc.portrait']({}, { name: 'Mira' }), filed, 'removed: the main portrait');
            assert.equal('formPortraits' in api.getState().npcs.find(item => item.id === npc.id), false);
            assert.equal(await api.setPortrait(npc.id, file('raven.png'), { chatKey, form: 'Raven' }), true);
            assert.equal(def.queries['npc.portrait']({}, { name: 'Mira' }), raven);
            // A form's picture over the file limit is made smaller until it can be filed; one that cannot be filed is shown, and the filed one stays.
            const big = `data:image/webp;base64,${'A'.repeat(600000)}`;
            const fakeCanvas = document.createElement;
            globalThis.Image = class { width = 3000; height = 2000; set src(value) { queueMicrotask(() => this.onload?.()); } };
            document.createElement = tag => { if (tag !== 'canvas') return fakeCanvas.call(document, tag); const canvas = { getContext: () => ({ drawImage() {} }), toDataURL: () => (canvas.width > 1200 ? big : 'data:image/webp;base64,U21hbGw=') }; return canvas; };
            assert.equal(await api.setPortrait(npc.id, file('large.png'), { chatKey, form: 'Raven' }), true);
            const rows = () => api.getState().npcs.find(item => item.id === npc.id).formPortraits;
            assert.deepEqual([rows().length, rows()[0].width, rows()[0].sourceName], [1, 1196, 'large.png']);
            const fitted = rows()[0].path;
            assert.equal(def.queries['npc.portrait']({}, { name: 'Mira' }), fitted);
            document.createElement = tag => (tag === 'canvas' ? { getContext: () => ({ drawImage() {} }), toDataURL: () => big } : fakeCanvas.call(document, tag));
            assert.equal(await api.setPortrait(npc.id, file('huge.png'), { chatKey, form: 'Raven' }), true);
            assert.equal(api.formPortraits(npc.id).Raven.dataUrl, big, 'shown while the page is open');
            assert.deepEqual(rows().map(row => row.path), [fitted], 'the filed one is still there');
            assert.equal(await api.updateAppearance(npc.id, { currentForm: 'Human' }, { chatKey, lockAppearance: true }), true);
            assert.equal(def.queries['npc.portrait']({}, { name: 'Mira' }), filed);
        } finally {
            document.createElement = originalCreate;
            globalThis.FileReader = originalReader;
            globalThis.Image = originalImage;
        }
        assert.equal(def.queries['npc.portrait']({}, { name: 'Nobody' }), null);

        // The host goes away and a v1 Story Block takes its place: still no v1 registry.
        globalThis.StoryBlock = { apiVersion: 1, registerTab: tab => mockState.storyBlockTabs.push(tab), unregisterTab() {}, refresh() {} };
        const v2 = await import(pathToFileURL(path.join(extRoot, 'src', 'storysuite-v2.js')).href);
        const adapter = v2.startPeopleAdapter();
        assert.equal(adapter.check(), false);
        assert.equal(globalThis.StorySuite, undefined, 'no v1 registry with a v1 host either');
        adapter.stop();
    });
});

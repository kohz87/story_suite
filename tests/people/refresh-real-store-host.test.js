// Automatic Refresh (Refresh every = 3) with NPC State's real index.js on the testkit's real Story Block host: real SillyTavern events, sdk and store,
// only the model is faked. No mark reached a real chat's store while the host could not answer `npc.replySid` (the other one-pass rigs fake that answer).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const at = path => JSON.stringify(new URL(path, import.meta.url).href);

// Runs in the child after runtime-smoke.mjs's SillyTavern stubs, with the testkit's context and Story Block in place of the synthetic ones.
const SCENE = `
globalThis.document.documentElement = { dataset: {} };
globalThis.document.readyState = 'loading';
fs.cpSync(path.join(sourceRoot, 'src'), path.join(extRoot, 'src'), { recursive: true });
const { createHost } = await import(${at('../../testkit/index.js')});
const host = await createHost({ st: { extensionSettings: mockState.extensionSettings } });
const calls = [];
Object.assign(host.ctx, {
    chatId: 'smoke-chat', getCurrentChatId: () => 'smoke-chat', characters: [{ name: 'Megumin', avatar: 'megumin.png' }], characterId: 0, groupId: null,
    name1: 'Kazuma', name2: 'Megumin', swipe: { state: () => 'none' }, Popup: MockPopup, POPUP_TYPE, POPUP_RESULT, updateMessageBlock() {}, saveSettingsDebounced() {},
    generateRaw: async args => {
        const system = String(args?.systemPrompt || '');
        if (/reconciliation scanner/i.test(system) && /TARGETED REFRESH/.test(args.prompt)) calls.push(host.ctx.chat.length);
        return JSON.stringify({ npcs: [{ name: 'Yunyun', present: true, mood: 'fierce', relationshipImpact: 'none' }] });
    },
});
mockState.context = host.ctx;
globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(host.sdk), sdk: host.sdk };
try {
    await import(pathToFileURL(path.join(extRoot, 'index.js')).href);
    await sleep(30);
    for (const name of ['app_ready', 'extension_settings_loaded', host.ctx.eventTypes.CHAT_CHANGED]) await host.ctx.eventSource.emit(name);
    await sleep(100);
    Object.assign(mockState.extensionSettings.storySuite.modules['npc-state-delta'], { narrationCapture: true, narrationCaptureCatchUp: 3, fillEmptyProfileLater: false });
    const first = '~ place Far Ford | kind: village | region: Downs\\n+ npc Yunyun | ferry hand | a short woman in a red coat\\n+ present Yunyun';
    const stored = [];
    const made = [];
    for (let reply = 0; reply < 7; reply += 1) {
        await host.send('And then?', 'Yunyun squares her shoulders.\\n\\n<Changes>\\n' + (reply ? '~ npc Yunyun | mood: bright' : first) + '\\n</Changes>');
        await sleep(400);
        stored.push(JSON.parse(host.head().domains.people?.refreshMarks ?? 'null')?.npc_yunyun ?? null);
        made.push(calls.length);
    }
    const before = host.head().domains.people.refreshMarks;
    host.store.rebuild();
    console.log('RESULT ' + JSON.stringify({ stored, made, rebuilt: host.head().domains.people.refreshMarks === before }));
} finally {
    for (const handle of pendingHostTimers) nativeClearTimeout(handle);
    pendingHostTimers.clear();
    delete globalThis.__npcMock;
    fs.rmSync(tempRoot, { recursive: true, force: true });
    process.exit(process.exitCode);
}
`;

test('Refresh every = 3 with a present person: the real store keeps the seen and took marks and a Refresh runs every third reply', () => {
    const source = fs.readFileSync(new URL('./runtime-smoke.mjs', import.meta.url), 'utf8')
        .replace('const here = path.dirname(fileURLToPath(import.meta.url));', `const here = ${JSON.stringify(here)};`);
    const cut = source.indexOf('\ntry {\n    await import(pathToFileURL(path.join(extRoot, \'index.js\'))');
    assert.ok(cut > 0, 'the runtime smoke import marker');
    const out = execFileSync(process.execPath, ['--import', new URL('./active-runtime-test-setup.mjs', import.meta.url).href, '--input-type=module'],
        { input: source.slice(0, cut) + SCENE, encoding: 'utf8', timeout: 180000, maxBuffer: 16 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
    const line = out.split('\n').find(text => text.startsWith('RESULT '));
    assert.ok(line, 'the scene printed its result');
    const { stored, made, rebuilt } = JSON.parse(line.slice(7));
    assert.deepEqual(stored.at(-1)?.seen, [4, 5, 6]);
    assert.deepEqual(stored.at(-1)?.took, [3, 6]);
    assert.deepEqual(made, [0, 0, 0, 1, 1, 1, 2]);
    assert.equal(rebuilt, true, 'a rebuild gives the same marks');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchScannerRequest } from '../../modules/people/calls/scanner-routing.js';

const payload = { systemPrompt: 'scanner system', prompt: 'scanner payload', responseLength: 777, quietToLoud: false, instructOverride: true, trimNames: false };
// A host with one scanner profile on the Background connection; `custom` makes it a Custom (OpenAI-compatible) profile with the owner's own header text.
function fixture({ custom }) {
    const profiles = [{ id: 'fast', name: 'Scanner Fast', api: custom ? 'custom' : 'openai', preset: 'Mine', supported: true }];
    const calls = [];
    const parse = text => Object.fromEntries(text.split('\n').map(line => line.split(': ')));
    // as in SillyTavern: the libraries sit on the global, not on the context
    globalThis.SillyTavern = { ...globalThis.SillyTavern, libs: { yaml: { parse } } };
    return {
        calls,
        ctx: {
            extensionSettings: { storySuite: { core: { backgroundConnection: 'Scanner Fast' } }, connectionManager: { profiles, selectedProfile: 'x' }, disabledExtensions: [] },
            CONNECT_API_MAP: { custom: { selected: 'openai', source: 'custom' }, openai: { selected: 'openai', source: 'openai' } },
            chatCompletionSettings: { chat_completion_source: 'custom' },
            getPresetManager: () => ({ getCompletionPresetByName: () => ({ chat_completion_source: 'custom', custom_include_headers: 'X-Mine: 1' }) }),
            ConnectionManagerRequestService: {
                getProfile: id => profiles.find(p => p.id === id),
                isProfileSupported: () => true,
                sendRequest(...args) { calls.push(args); return Promise.resolve({ content: '{"npcs":[]}' }); },
            },
        },
    };
}

test('a Custom scanner profile asks for low effort and labels the call, keeping the owner header', async () => {
    const { ctx, calls } = fixture({ custom: true });
    await dispatchScannerRequest(ctx, payload, { label: 'chat refresh for Ada' });
    const extra = calls[0][4];
    assert.equal(extra.reasoning_effort, 'low');
    assert.deepEqual(JSON.parse(extra.custom_include_headers), { 'X-Mine': '1', 'X-Story-Suite-Call': 'npc-refresh' });
    assert.deepEqual(JSON.parse(extra.custom_include_body), { reasoning_effort: 'low' });
});

test('another kind of profile is sent exactly the four arguments as before', async () => {
    const { ctx, calls } = fixture({ custom: false });
    await dispatchScannerRequest(ctx, payload, { label: 'automatic dossier scan' });
    assert.equal(calls[0].length, 4);
    assert.deepEqual(calls[0][3], { stream: false, signal: calls[0][3].signal, extractData: true, includePreset: true, includeInstruct: true });
});

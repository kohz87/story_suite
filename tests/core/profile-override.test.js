import test from 'node:test';
import assert from 'node:assert/strict';
import { stModelCall } from '../../core/model-call-parts/st-call.js';
import { callKind, npcCallKind, effortFor } from '../../core/model-call-parts/call-kind.js';
import { profileOverride } from '../../core/model-call-parts/profile-override.js';

// A tiny stand-in for the host's YAML reader: JSON, or "key: value" lines (a "- " list of them); anything else throws, as a broken text does.
const yaml = {
    parse(text) {
        try { return JSON.parse(text); } catch { /* not JSON */ }
        const list = text.trim().startsWith('- ');
        const items = text.split('\n').map(line => {
            const match = /^(?:- )?([\w-]+): (.+)$/.exec(line.trim());
            if (!match) throw new Error('bad text');
            return { [match[1]]: Number.isNaN(Number(match[2])) ? match[2] : Number(match[2]) };
        });
        return list ? items : Object.assign({}, ...items);
    },
};

// A fake host: a Custom profile named "Cheap" whose preset carries the owner's own headers and body text; it records every sendRequest.
function host({ preset = {}, live = {}, api = 'custom', profile = {}, noYaml = false, noPreset = false } = {}) {
    const sent = [];
    const raws = [];
    const profiles = [{ id: 'p1', name: 'Cheap', api, preset: noPreset ? '' : 'Mine', ...profile }];
    const ctx = {
        extensionSettings: { disabledExtensions: [], connectionManager: { profiles } },
        CONNECT_API_MAP: { custom: { selected: 'openai', source: 'custom' }, openai: { selected: 'openai', source: 'openai' }, ooba: { selected: 'textgenerationwebui', type: 'ooba' } },
        chatCompletionSettings: { chat_completion_source: 'custom', custom_include_headers: '', custom_include_body: '', ...live },
        getPresetManager: () => ({ getCompletionPresetByName: name => (name === 'Mine' ? { chat_completion_source: 'custom', ...preset } : undefined) }),
        substituteParams: text => text.replace('{{who}}', 'Ada'),
        generateRaw: (...args) => { raws.push(args); return 'chat answer'; },
        ConnectionManagerRequestService: { sendRequest: async (...args) => { sent.push(args); return { content: 'ok' }; } },
    };
    // as in SillyTavern: the libraries sit on the global, not on the context
    globalThis.SillyTavern = { getContext: () => ctx, libs: noYaml ? {} : { yaml } };
    return { ctx, sent, raws };
}
const ask = (request = {}) => stModelCall('hello', { profile: 'Cheap', role: 'quick', module: 'story-director arc judge', ...request });
const extraOf = h => h.sent[0][4];

test('quick asks for low thinking, with the kind header, over the owner\'s empty preset text', async () => {
    const h = host();
    await ask();
    const extra = extraOf(h);
    assert.equal(extra.reasoning_effort, 'low');
    assert.deepEqual(JSON.parse(extra.custom_include_body), { reasoning_effort: 'low' });
    assert.deepEqual(JSON.parse(extra.custom_include_headers), { 'X-Story-Suite-Call': 'judge' });
    assert.deepEqual(h.sent[0].slice(0, 4).map(item => (typeof item === 'object' && !Array.isArray(item) ? Object.keys(item).sort() : item)).length, 4);
});

test('background and other roles ask for low', async () => {
    const h = host();
    await ask({ role: 'background', module: '', feature: 'story-director.arc' });
    assert.equal(extraOf(h).reasoning_effort, 'low');
    assert.equal(JSON.parse(extraOf(h).custom_include_headers)['X-Story-Suite-Call'], 'arc');
    assert.equal(effortFor('quick'), 'low');
    assert.equal(effortFor(''), 'low');
});

test('the owner\'s own headers and body keys are kept (list and map forms, macros filled)', async () => {
    const h = host({ preset: { custom_include_headers: '- X-Mine: {{who}}\n- X-Other: 2', custom_include_body: 'top_k: 5\nmin_p: 0.1' } });
    await ask();
    assert.deepEqual(JSON.parse(extraOf(h).custom_include_headers), { 'X-Mine': 'Ada', 'X-Other': 2, 'X-Story-Suite-Call': 'judge' });
    assert.deepEqual(JSON.parse(extraOf(h).custom_include_body), { top_k: 5, min_p: 0.1, reasoning_effort: 'low' });
});

test('a preset without the key falls back to the live setting; the preset\'s own empty key wins', async () => {
    let h = host({ live: { custom_include_headers: 'X-Live: yes' } });
    await ask();
    assert.deepEqual(JSON.parse(extraOf(h).custom_include_headers), { 'X-Live': 'yes', 'X-Story-Suite-Call': 'judge' });
    h = host({ live: { custom_include_headers: 'X-Live: yes' }, preset: { custom_include_headers: '' } });
    await ask();
    assert.deepEqual(JSON.parse(extraOf(h).custom_include_headers), { 'X-Story-Suite-Call': 'judge' });
});

test('an owner who already sets a thinking key keeps it: no effort is added; an own call header is kept', async () => {
    const h = host({ preset: { custom_include_body: 'reasoning_effort: high', custom_include_headers: 'x-story-suite-call: mine' } });
    await ask();
    const extra = extraOf(h);
    assert.equal(extra, undefined);
    assert.equal(h.sent[0].length, 4);
});

test('text that cannot be read sends no header and no effort and replaces nothing', async () => {
    let h = host({ preset: { custom_include_headers: 'no colon here', custom_include_body: '{{{' } });
    await ask();
    assert.equal(h.sent[0].length, 4);
    // no reader for the host's text: the owner's header text stays alone; the empty body text can still take the effort
    h = host({ preset: { custom_include_headers: 'X-Mine: 1' }, noYaml: true });
    await ask();
    assert.equal(Object.hasOwn(extraOf(h), 'custom_include_headers'), false);
    assert.equal(extraOf(h).reasoning_effort, 'low');
    h = host({ preset: { custom_include_headers: 'X-Mine: 1' } });
    h.ctx.getPresetManager = () => { throw new Error('no manager'); };
    await ask();
    assert.equal(h.sent[0].length, 4);
});

test('another source or a text-completion profile is left exactly as before; so is no preset on the profile', async () => {
    let h = host({ api: 'openai' });
    await ask();
    assert.equal(h.sent[0].length, 4);
    h = host({ api: 'ooba' });
    await ask();
    assert.equal(h.sent[0].length, 4);
    h = host({ noPreset: true, live: { custom_include_headers: 'X-Live: yes' } });
    await ask();
    assert.deepEqual(JSON.parse(extraOf(h).custom_include_headers), { 'X-Story-Suite-Call': 'judge' });
});

test('the chat\'s own connection takes the same generateRaw arguments as before', async () => {
    const h = host();
    assert.equal(await stModelCall('hello', { system: 'sys', maxTokens: 123, role: 'quick', module: 'x' }), 'chat answer');
    assert.equal(h.sent.length, 0);
    assert.deepEqual(h.raws, [[{ prompt: 'hello', systemPrompt: 'sys', responseLength: 123 }]]);
});

test('kinds: each helper and Director part, and the NPC State labels (no name is read)', () => {
    const module = text => callKind({ module: text });
    assert.equal(module('story-director (pre-roll)'), 'preroll');
    assert.equal(module('story-director (repair of a missing block)'), 'repair');
    assert.equal(module('story-director (safety net)'), 'safety-net');
    assert.equal(module('story-director cast'), 'cast');
    assert.equal(module('story-director roll judge'), 'judge');
    assert.equal(module('story-director open templates'), 'open-events');
    assert.equal(callKind({ module: 'story-director', feature: 'story-director.arc' }), 'arc');
    assert.equal(callKind({}), 'other');
    assert.equal(npcCallKind('automatic dossier scan'), 'npc-scan');
    assert.equal(npcCallKind('relationship pass 2'), 'npc-relationship');
    assert.equal(npcCallKind('chat refresh for Ada'), 'npc-refresh');
    assert.equal(npcCallKind('backfill for Ada'), 'npc-fillin');
    assert.equal(npcCallKind('dossier import for Ada'), 'npc-fillin');
    assert.equal(npcCallKind('backfill batch of 3'), 'npc-fillin');
    assert.equal(npcCallKind('backfill batch of 3 (JSON retry)'), 'npc-fillin');
    assert.equal(npcCallKind('scanner'), 'npc-scan');
    assert.equal(npcCallKind('something else'), 'other');
    assert.equal(profileOverride(null, null), undefined);
});

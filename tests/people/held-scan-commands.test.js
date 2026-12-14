// What a scan tells the host about a person (their meeting and mood) while the host cannot take it yet is kept and sent once it can, also when SillyTavern
// numbers the reply (swipe 0) meanwhile: the same message on its first swipe. Another swipe is another reply, and takes it back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { peopleRig } from './helpers/people-rig.js';

globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the runtime part's imports load
const { createHostedPart } = await import('../../modules/people/runtime/runtime-hosted.js');
const { pageHandles } = await import('../../modules/people/runtime/handles.js');
const pause = ms => new Promise(done => setTimeout(done, ms));

// A scan's meeting and mood for a new person, held while the host finishes; `moves(message)` is what happens to the reply meanwhile. Returns what the host kept.
async function held(t, message, moves) {
    const kept = [];
    let busy = true;
    const refused = [];
    const command = (sdk, name, rest) => {
        if (!/^npc\.(mood|meet|adjust)$/.test(name)) return sdk.command(name, ...rest);
        if (busy) { refused.push(name); return { ok: false, code: 'RESTORE_PENDING', message: 'finishing' }; }
        kept.push(name);
        return { ok: true };
    };
    const rig = await peopleRig(t, { linesMode: true, wrapSdk: sdk => ({ ...sdk, query: (...args) => sdk.query(...args), command: async (name, ...rest) => command(sdk, name, rest) }) });
    await rig.reply('a');
    const was = { context: globalThis.__npcMock.context, hosted: pageHandles.hosted };
    t.after(() => { globalThis.__npcMock.context = was.context; pageHandles.hosted = was.hosted; });
    globalThis.__npcMock.context = { ...was.context, chat: [{ mes: 'Hi', is_user: true }, message] };
    pageHandles.hosted = true;
    const part = createHostedPart({ peopleAdapter: rig.adapter }, { getChatKey: () => 'k', getChatState: () => rig.live.state, chatHydrationStatus: () => 'ready', latestMessageId: () => 1, latestReplyIndex: () => 1 });
    const orla = { id: 'npc_orla', name: 'Orla', present: true, lifeState: 'alive', mood: 'glad', personality: 'Wry.', updatedAt: 1, relationship: {} };
    part.forwardRelationshipChangesToHost([], [orla], 1, part.chatHeadMark());
    for (let i = 0; i < 100 && !refused.length; i += 1) await pause(20);
    assert.ok(refused.length, 'the host was asked while it was busy');
    moves(message);
    busy = false;
    for (let i = 0; i < 200 && !kept.includes('npc.mood'); i += 1) await pause(20);
    return kept;
}

test('a held meeting and mood reach the host when SillyTavern numbers the reply meanwhile', async t => {
    const kept = await held(t, { mes: 'She smiles.', is_user: false }, message => { message.swipe_id = 0; });
    assert.ok(kept.includes('npc.meet') && kept.includes('npc.mood'), kept.join());
});

test('and are let go when the reply is swiped to another one', async t => {
    assert.deepEqual(await held(t, { mes: 'She smiles.', is_user: false }, message => { message.swipe_id = 1; }), []);
});

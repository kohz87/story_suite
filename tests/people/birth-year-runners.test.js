// The real scan and fill runners with a hosted clock (the synthetic host, a stubbed scanner answer, the real adapter): a merge is dated by the reply
// its evidence came from, a catch-up window's newest reply or the reply that asked for a queued fill, never by the reply being processed.
import test from 'node:test';
import { runEditorHostScenario } from './editor-host.mjs';

// Story Block's side: the story is in 611 up to reply `mockState.oldThrough` and in 614 after it.
const prelude = async () => {
    mockState.extensionSettings.storySuite.modules['npc-state-delta'].scanDepth = 6;
    mockState.oldThrough = 1000;
    const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const sdk = {
        registerModule() {},
        command: async () => ({ ok: true }),
        query: (name, args = {}) => {
            if (name === 'director.calendar') return { era: 'CY', months: names.map((month, at) => ({ name: month, days: days[at] })), leapYears: false };
            if (name === 'director.time') {
                const index = Number.isInteger(args.asOf) ? args.asOf : mockState.context.chat.length - 1;
                return { minutes: ((index <= mockState.oldThrough ? 611 : 614) * 365 + 273) * 1440 };
            }
            return name === 'npc.meters' || name === 'scene.present' ? [] : null;
        },
        settings: () => ({}),
    };
    globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(sdk), sdk };
};
const SCENARIO_HELPERS = `
    const row = extra => ({ name: 'Nasai', present: true, role: 'hunter', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipDelta: { trust: 0, affection: 0, desire: 0, tension: 0 }, ...extra });
    const push = (user, text) => {
        mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: user });
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: text, swipe_id: 0, swipes: [text] });
        return mockState.context.chat.length - 1;
    };
    const receive = async id => { await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(id))); await sleep(600); };
    const nasai = () => globalThis.NPCStateDelta.getDossierState().npcs.find(npc => npc.name === 'Nasai');
`;
// (the scenario runs in the child host as source text)
const scenario = body => new Function(`return async () => {${SCENARIO_HELPERS}${body}}`)();

test('a catch-up scan of earlier replies dates what it reads by the newest reply it read', () => {
    runEditorHostScenario('age-catch-up', scenario(`
        await sleep(400);
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        mockState.quietResponder = async () => JSON.stringify({ npcs: [] });
        await receive(push('Hello.', 'The hall waits.'));
        let first = null;
        for (let i = 0; i < 16; i += 1) {
            const id = push('Go on ' + i + '.', 'Nasai, a hunter of twelve, speaks (' + i + ').');
            if (first === null) first = id;
        }
        mockState.oldThrough = mockState.context.chat.length - 2;   // only the reply being processed is in 614
        let reads = 0;
        mockState.quietResponder = async (args = {}) => {
            if (!/dossier scanner/.test(String(args.systemPrompt || ''))) return JSON.stringify({ npcs: [] });
            reads += 1;
            return JSON.stringify({ npcs: reads === 1 ? [row({ age: '12' })] : [] });
        };
        await receive(mockState.context.chat.length - 1);
        const npc = nasai();
        if (!npc) throw new Error('Error: Nasai was not admitted');
        if (npc.birthDate?.year !== 599) throw new Error('Error: expected born 599, actual ' + npc.birthDate?.year);
    `), { prelude });
});

test('a queued fill processed later dates what it reads by the reply that asked for it', () => {
    runEditorHostScenario('age-queued-fill', scenario(`
        await sleep(400);
        mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: 'The guild hall is quiet.' });
        let fillWorks = false;
        let fills = 0;
        mockState.quietResponder = async (args = {}) => {
            const system = String(args.systemPrompt || '');
            if (/backfill scanner/.test(system)) {
                fills += 1;
                if (!fillWorks) throw Object.assign(new Error('the call was cancelled'), { code: 'NPC_SCANNER_ROUTE_CANCELLED' });   // (the request stays queued)
                return JSON.stringify({ npcs: [row({ age: '12' })] });
            }
            return JSON.stringify({ npcs: /dossier scanner/.test(system) && !fillWorks ? [row({})] : [] });
        };
        const asked = push('Who is here?', 'Nasai, a hunter, waits.');
        mockState.oldThrough = asked;
        await receive(asked);
        const waiting = globalThis.NPCStateDelta.getState().pendingBackfills || [];
        if (!waiting.some(item => item.requestedMessageId === asked)) throw new Error('Error: no fill waits: ' + JSON.stringify(waiting) + ' fills ' + fills);
        fillWorks = true;
        await receive(push('Later.', 'Years later, the hall is quiet.'));   // (naming them would queue a new repair for this reply)
        const npc = nasai();
        if (npc?.age !== '12') throw new Error('Error: the fill did not land: ' + npc?.age + ' fills ' + fills);
        if (npc.birthDate?.year !== 599) throw new Error('Error: expected born 599, actual ' + npc.birthDate?.year);
    `), { prelude });
});

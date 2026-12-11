// A pack's named lore figures carry a picture (`packs.figures`): the dossier of a met person who answers to exactly one of them gets it in the same
// recorded write as a cast picture. A picture of their own is kept, a removed one is never put back, a name two figures share gets none, a cast
// dossier is the cast's, an unmet figure is never made, and a swipe leaves it all exact.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runHostScenario } from './helpers/host-scenario.js';
import { scenarioOutput } from './cast-dossier.helpers.js';

test('runtime: a met figure\'s dossier gets the figure\'s picture once; own, removed, shared-name and cast dossiers are left as they are; a swipe keeps it exact', () => {
    const png1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const png2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const mine = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const scenario = async () => {
        const api = globalThis.NPCStateDelta;
        assert.ok(await waitFor(() => mockState.sdk.registered.length === 1));
        const sdk = mockState.sdk;
        const say = async text => {
            mockState.context.chat.push({ is_user: true, is_system: false, name: 'Kazuma', mes: 'And then?' });
            const userId = mockState.context.chat.length - 1;
            await Promise.all((mockState.listeners.get('message_sent') || []).map(fn => fn(userId)));
            mockState.context.chat.push({ is_user: false, is_system: false, name: 'Megumin', mes: text, swipe_id: 0, swipes: [text] });
            const id = mockState.context.chat.length - 1;
            await Promise.all((mockState.listeners.get('message_received') || []).map(fn => fn(id)));
            await Promise.all((mockState.listeners.get('character_message_rendered') || []).map(fn => fn(id)));
            await sleep(150);
            return id;
        };
        const turn = async () => { await sdk.turn({ type: 'normal' }); await sleep(300); };
        const row = name => ({ name, present: true, role: 'traveller', identityKind: 'proper_name', dossierSignal: 'high', dossierReason: 'named', directInteraction: true, relationshipImpact: 'none', relationshipReason: '' });
        const plainFetch = globalThis.fetch;
        const uploads = [];
        globalThis.fetch = async (url, options = {}) => {
            if (url === '/api/files/verify') return { ok: true, status: 200, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, mockState.files.has(path)])) };
            if (url === '/api/files/upload' && JSON.parse(options.body).name.startsWith('npc-state-delta-portrait-')) uploads.push(JSON.parse(options.body).name);
            return plainFetch(url, options);
        };
        const byName = name => api.getState().npcs.find(npc => npc.name === name);
        const NAMES = ['Wren Tallow', 'Pim Ashby', 'Marlow Venn', 'Hollis Brack', 'Tobin Reed'];
        const shape = name => { const npc = byName(name); return npc ? { path: npc.portrait?.path ?? null, mine: Boolean(npc.portrait?.dataUrl), source: npc.portrait?.sourceName ?? null, from: npc.figurePortrait ?? null, removed: npc.figurePortraitRemoved === true, cast: Boolean(npc.castFrom) } : null; };
        const all = () => Object.fromEntries(NAMES.map(name => [name, shape(name)]));
        const out = {};

        // The story meets five people (a scan makes their dossiers); the pack has no figure pictures yet.
        mockState.quietResponder = async () => JSON.stringify({ npcs: NAMES.map(row) });
        await say('Wren Tallow, Pim Ashby, Marlow Venn, Hollis Brack and Tobin Reed share the fire.');
        await turn();
        const state = api.getState();
        const pim = state.npcs.find(npc => npc.name === 'Pim Ashby');
        pim.portrait = { dataUrl: 'MINE', mime: 'image/png', sourceName: 'mine.png', updatedAt: 5 };
        state.portraitAssets = { ...state.portraitAssets, [pim.id]: structuredClone(pim.portrait) };
        state.npcs.find(npc => npc.name === 'Tobin Reed').castFrom = { key: 'vale:tobin', pack: 'vale', id: 'tobin', packName: 'Vale' };
        state.userDismissedGroups = [];
        await api.installState(state);
        out.before = all();

        // The figures' pictures are imported: the next reply fills the two who answer to one figure each; Pim keeps hers; Hollis answers to two.
        const fig = (title, file, pic, pack = 'vale') => ({ pack, title, file, names: [title], url: pic });
        sdk.figures = [fig('Wren Tallow', 'wren.webp', 'PNG1'), fig('Pim Ashby', 'pim.webp', 'PNG2'), fig('Marlow Venn', 'marlow.webp', 'PNG2'), fig('Hollis Brack', 'hollis.webp', 'PNG1'),
            fig('Hollis Brack', 'hollis2.webp', 'PNG2', 'other'), fig('Tobin Reed', 'tobin.webp', 'PNG1'), fig('Ivo Unmet', 'ivo.webp', 'PNG1')];
        const fillAt = await say('The fire burns low.');
        await turn();
        await sleep(300);
        out.filled = all();
        out.count = api.getState().npcs.length;
        out.uploads = uploads.length;
        out.sidecarHoldsImage = [...mockState.files.entries()].some(([path, text]) => /\/npc-state-delta-[a-z0-9]+\.json$/.test(path) && (text.includes('ChwGA60e6kg') || text.includes('EhQGAhKmMIQ')));

        // A swipe of the very reply the pictures were given at leaves them exact, nothing written again.
        const swipeHead = async text => {
            const chat = mockState.context.chat;
            const at = chat.length - 1;
            chat[at] = { is_user: false, is_system: false, name: 'Megumin', swipe_id: 1, mes: text, swipes: [chat[at].mes, text] };
            mockState.swipeState = 'swiping';
            eventSource.emit('message_swiped', at);
            await sleep(200);
            eventSource.emit('message_received', at);
            await sleep(300);
            mockState.swipeState = 'none';
            await sleep(300);
            await turn();
        };
        const filledWren = JSON.stringify(byName('Wren Tallow').portrait);
        await swipeHead('The fire burns lower.');
        out.fillSwiped = { ...all(), uploads: uploads.length, same: JSON.stringify(byName('Wren Tallow').portrait) === filledWren };

        // The reader removes Marlow's picture: it is recorded and never put back.
        out.removed = await api.removePortrait(byName('Marlow Venn').id, { chatKey: api.uiStatus().chatKey });
        await sleep(200);
        await say('Nobody moves.');
        await turn();
        await sleep(300);
        out.afterRemoval = all();

        // A swipe of the head reply: everything stays as it was, nothing is written again.
        const stamp = JSON.stringify(byName('Wren Tallow').portrait);
        await swipeHead('The fire crackles.');
        out.afterSwipe = { ...all(), count: api.getState().npcs.length, uploads: uploads.length, same: JSON.stringify(byName('Wren Tallow').portrait) === stamp };
        out.fillAt = fillAt;
        console.log('RESULT ' + JSON.stringify(out));
    };
    const prelude = async () => {
        const sdk = {
            registered: [], handlers: {}, figures: [],
            registerModule(def) { sdk.registered.push(def); },
            on(name, fn) { const was = sdk.handlers[name]; sdk.handlers[name] = async (...args) => { await was?.(...args); return fn(...args); }; return () => {}; },
            turn: async turn => { await sdk.handlers.turn?.(turn); },
            command: async () => ({ ok: true, receipt: { summary: '' } }),
            query: name => (name === 'director.cast' ? []
                : name === 'npc.castMade' ? {}
                : name === 'packs.list' ? [{ id: 'vale', name: 'Vale', version: '1.0.0' }]
                : name === 'packs.figures' ? sdk.figures.map(figure => ({ ...figure, url: { PNG1: 'PNG1DATA', PNG2: 'PNG2DATA' }[figure.url] }))
                : name === 'packs.portrait' ? null
                : name === 'scene.present' ? [] : null),
            settings: () => ({}),
        };
        mockState.sdk = sdk;
        globalThis.StoryBlock = { apiVersion: 2, ready: Promise.resolve(sdk), sdk };
    };
    const source = scenario.toString().replace("'MINE'", JSON.stringify(mine).replaceAll('"', "'"));
    const preludeSource = prelude.toString().replace("'PNG1DATA'", JSON.stringify(png1)).replace("'PNG2DATA'", JSON.stringify(png2));
    const hosted = scenarioOutput(runHostScenario('figure-portrait', { toString: () => preludeSource }, { toString: () => source }));
    const none = cast => ({ path: null, mine: false, source: null, from: null, removed: false, cast });
    assert.deepEqual(hosted.before['Wren Tallow'], none(false), 'no figure pictures yet');
    assert.equal(hosted.before['Pim Ashby'].mine, true);
    // The fill.
    const wren = hosted.filled['Wren Tallow'];
    assert.match(wren.path, /^\/user\/files\/npc-state-delta-portrait-[a-f0-9]{40}\.png$/, 'Wren has the figure\'s picture, as a file named by its content');
    assert.deepEqual([wren.source, wren.from], ['wren.webp', { pack: 'vale', title: 'Wren Tallow', file: 'wren.webp' }]);
    assert.equal(hosted.filled['Marlow Venn'].source, 'marlow.webp');
    assert.deepEqual(hosted.filled['Pim Ashby'], { ...none(false), mine: true, source: 'mine.png' }, 'Pim keeps the picture the reader set');
    assert.deepEqual(hosted.filled['Hollis Brack'], none(false), 'a name two figures share gets neither picture');
    assert.deepEqual(hosted.filled['Tobin Reed'], none(true), 'a cast dossier is the cast sync\'s alone');
    assert.equal(hosted.count, 5, 'no dossier is made for an unmet figure (Ivo) or lost');
    assert.equal(hosted.uploads, 2, 'two pictures, one file each');
    assert.equal(hosted.sidecarHoldsImage, false, 'the chat\'s saved state holds no picture');
    // A swipe of the fill reply.
    assert.equal(hosted.fillSwiped.same, true, 'the very same picture record after a swipe of the reply it was given at');
    assert.deepEqual(hosted.fillSwiped['Wren Tallow'].from, wren.from);
    assert.deepEqual(hosted.fillSwiped['Marlow Venn'], hosted.filled['Marlow Venn']);
    assert.equal(hosted.fillSwiped.uploads, 2, 'nothing written again');
    // The removal.
    assert.equal(hosted.removed, true);
    assert.deepEqual(hosted.afterRemoval['Marlow Venn'], { ...none(false), from: { pack: 'vale', title: 'Marlow Venn', file: 'marlow.webp' }, removed: true }, 'recorded and not put back');
    assert.equal(hosted.afterRemoval['Wren Tallow'].path, wren.path);
    // The swipe.
    assert.equal(hosted.afterSwipe.same, true, 'the very same picture record after a swipe');
    assert.deepEqual(hosted.afterSwipe['Marlow Venn'], hosted.afterRemoval['Marlow Venn'], 'the removal holds after a swipe');
    assert.deepEqual(hosted.afterSwipe['Pim Ashby'], hosted.filled['Pim Ashby']);
    assert.deepEqual(hosted.afterSwipe['Hollis Brack'], none(false));
    assert.equal(hosted.afterSwipe.count, 5);
    assert.equal(hosted.afterSwipe.uploads, 2, 'nothing is written again');
});

// The Director's prompt diet (3 Nov): short grammar lines, the rare kinds taught only while the story uses them (the check rule is the
// Checks module's, said once). The lines the parser reads are the same as before: every kind is still written, kept and replayed.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { checksModule } from '../../../../modules/checks/module.js';
import { rareKindsUsed } from '../../../../modules/director/rare-kinds.js';

const STATIC_KEY = 'story_suite_static';
const sent = (host, key) => host.st.promptLog.filter(entry => entry.key === key && entry.value).map(entry => entry.value);
const reply = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const director = host => host.registry.contexts().find(entry => entry.moduleId === 'story-director');
// The Director's whole fixed prompt: its grammar lines, then its rules.
const promptOf = host => [...director(host).kinds.map(kind => kind.grammar).filter(Boolean), director(host).static()].join('\n');
const newHost = async (modules = []) => createHost({ modules: [...modules, createModule()] });

const EVERY_KIND = ['~ time June 3, 1200, 08:00 am', '~ place Harrow | kind: settlement', '+ present Elula',
    '+ clock Flood — the levee breaks | due: June 8, 1200, 08:00 am | shown: sign',
    '+ quest Wolf Hunt — kill wolves | goal: kill 3 wolves | giver: Danique | due: June 9, 1200, 08:00 am',
    '+ hook Herb Run — moonleaf for the healer | giver: Mother Ysolde',
    '+ agenda Bram — moves salt | now: Kesh', '+ secret Heir — the lost heir', '+ beat Storm — a storm | on: June 5, 1200, 08:00 am',
    '+ event Fair — the fair | on: June 14, 1200, 08:00 am',
    '+ world Plague — coughing in the docks | state: ongoing | place: Harrow', '+ faction Guild — the guild | area: docks | stance: wary',
    '+ route Harrow — Old Weir | hours: 2 | kind: road', '+ landmark Old Weir | region: the river | kind: ruin'];

test('a quiet story: the Director prompt is short and teaches world and faction separately', async () => {
    for (const modules of [[], []]) {
        const host = await newHost(modules);
        try {
            await host.send('Hello.', reply('Dawn.', ['~ time June 3, 1200, 08:00 am']));
            await host.send('Again.', 'More.');
            const text = promptOf(host);
            // 2,100: the World pulse's one static sentence (feature `story-director.pulse`, on by default) and the names part's `+ person` line
            // (feature `story-director.names`, on by default since the first real run) are in it.
            // 2,750: one example line for each thread kind and when to write it (about 570 characters, 12 Nov; generic placeholders): flash never wrote them without one.
            // 3,200 (measured 3,138 and 3,173 with the fight runner, 13 Nov): explicit world-news and faction triggers (create, update, end), with separate grammar lines for Assist.
            // 3,350 (measured 3,280, 13 Nov): the hook / quest line says when to close a job or lead and that + quest keeps the hook's name.
            // 3,400 (measured 3,350, 16 Nov): the hook / quest line says + quest takes the hook's name alone; its example is the bare line (B1.6).
            // 3,500 (measured 3,415, 16 Nov): the time line says a clock face is today's time and how to skip to a later day (B1.1).
            // 3,900 (measured 3,780 and 3,815 with the fight runner, 26 Nov): the pacing rule (let the story breathe, about 490 characters) and the grammar's "something new".
            // 3,950 (28 Nov): the time line's example gives an hour (tomorrow 4:50 am) and says next morning alone is 9 am (owner: a wake before five landed at 9).
            // 4,350 (14 Dec): who knows what, about 340 characters (owner: people off-screen knew what only the reader had seen).
            assert.ok(text.length < 4350, `${text.length} characters`);
            assert.match(text, /^\+ agenda\|event\|clock\|beat\|secret Name — summary/m);
            assert.match(text, /^\+ hook\|quest Name — /m);
            assert.match(text, /^~ time 9:30 am \(the clock now/m);
            // The rare kinds are not taught to a story that uses none of them.
            assert.doesNotMatch(text, /\+ route|\+ landmark|~ trip|World lines|\[World\]/);
            // Each kind is always taught on its own line, so the first of either can be recorded.
            assert.match(text, /^\+ world Name — /m);
            assert.match(text, /^\+ faction Name — /m);
            // The statics of the replies are the same bytes (the cache keeps its prefix).
            assert.equal(new Set(sent(host, STATIC_KEY)).size, 1);
        } finally {
            host.close();
        }
    }
});

test('the check rule is the Checks module\'s: said once, with Story Block\'s RPG on or off and with or without a fight module; a check line is read, a stray one too', async () => {
    const alone = await newHost([checksModule]);
    const withRpg = await newHost([checksModule]);
    const withFights = await newHost([checksModule]);
    withRpg.features.set('story-block.rpg', true);
    try {
        for (const host of [alone, withRpg, withFights]) {
            await host.send('Hello.', reply('Dawn.'));
            await host.send('Again.', 'More.');
            const text = host.st.promptLog.filter(entry => entry.key === STATIC_KEY && entry.value).at(-1).value;
            assert.equal(text.match(/^\? check <skill or stat> — .* \(no result: code rolls once, .*\[Happened\].* not rolled again\)$/gm)?.length, 1, 'one grammar line');
            assert.equal(text.match(/^Checks: /gm)?.length, 1, 'one teaching');
            assert.doesNotMatch(promptOf(host), /\? check|Checks:/, 'the Director says nothing of checks');
        }
        await withRpg.send('Check.', reply('He tries.', ['? check athletics — jump the gap | dc: hard']));
        assert.ok(withRpg.sdk.receipts().some(entry => /check/.test(entry.receipt.type)));
        // Written in the story just before the block: still taken.
        await withRpg.send('Check.', 'She eyes the lock.\n\n? check lockpicking — open the door | dc: hard\n\n<Changes>\n~ time 9:30 am\n</Changes>');
        assert.equal(withRpg.sdk.receipts().filter(entry => /check/.test(entry.receipt.type)).length, 2, 'a stray check line is taken');
    } finally {
        alone.close();
        withRpg.close();
        withFights.close();
    }
});

test('the heads are fixed: a route line written in the story is taken with no map, and a Re-read after a route exists takes the same lines', async () => {
    const host = await newHost();
    try {
        const stray = 'He rode out.\n\n+ route Oakvale — Brindle Ford | hours: 3 | kind: road\n\n<Changes>\n~ time June 3, 1200, 08:00 am\n</Changes>';
        // No map yet: the route grammar is not taught, and the line is read all the same.
        assert.doesNotMatch(promptOf(host), /\+ route/);
        await host.send('Go.', stray);
        assert.equal(Object.keys(host.head().domains.atlas.routes).length, 1, 'the stray route line is taken');
        assert.deepEqual(host.store.problems(), []);
        // The map is on now, so the grammar is taught; a rebuild (Re-read) reads the very same lines to the same state.
        await host.send('On.', 'The day.');
        assert.match(promptOf(host), /\+ route/);
        const live = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), live);
    } finally {
        host.close();
    }
});

test('a landmark the story wrote (a place it made, of any kind) turns on the route and landmark grammar', async () => {
    const host = await newHost();
    try {
        await host.send('Go.', reply('Ruins ahead.', ['~ time June 3, 1200, 08:00 am', '+ landmark Old Weir | region: the river | kind: ruin']));
        assert.deepEqual(host.store.problems(), []);
        await host.send('On.', 'The day.');
        assert.match(promptOf(host), /\+ route Place — Other Place .*; \+ landmark Name \| region/);
    } finally {
        host.close();
    }
});

test('route, landmark, trip and the World paragraphs are taught from the reply after the story keeps one, and every family line is still read', async () => {
    const host = await newHost();
    try {
        await host.send('Hello.', reply('Dawn.', EVERY_KIND));
        const problems = host.store.problems();
        assert.deepEqual(problems, []);
        const head = host.head().domains;
        assert.deepEqual(Object.values(head.director.threads).map(thread => thread.kind).sort(), ['agenda', 'beat', 'clock', 'event', 'hook', 'quest', 'secret']);
        assert.deepEqual(Object.values(head.chronicle.events).map(event => event.name), ['Plague']);
        assert.deepEqual(Object.values(head.chronicle.factions).map(faction => faction.name), ['Guild']);
        assert.equal(Object.keys(head.atlas.routes).length, 1);
        // The next prompt teaches the world, faction, route, landmark and trip lines and the two World paragraphs.
        await host.send('Go on.', 'The day.');
        const text = promptOf(host);
        for (const line of [/^\+ route Place — Other Place .*; \+ landmark Name \| region/m, /^~ trip Place \| by: /m, /World lines are for what changes the wider world/, /Events under \[World\] are under way/]) assert.match(text, line);
        const statics = sent(host, STATIC_KEY);
        assert.doesNotMatch(statics[0], /\+ route|~ trip|World lines/);
        assert.match(statics.at(-1), /World lines/);
        // A rebuild reads the same lines to the same state.
        const live = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), live);
    } finally {
        host.close();
    }
});

test('rareKindsUsed reads the state and the packs: a world event or faction, a route, a landmark', () => {
    const view = (domains, query) => ({ state: { domains }, ...(query ? { query } : {}) });
    assert.deepEqual(rareKindsUsed(view({})), { chronicle: false, map: false, routes: false });
    assert.deepEqual(rareKindsUsed(view({ chronicle: { events: {}, factions: {} }, atlas: { places: { a: { kind: 'settlement' } }, routes: {} } })), { chronicle: false, map: false, routes: false });
    assert.equal(rareKindsUsed(view({ chronicle: { events: { e: {} } } })).chronicle, true);
    assert.equal(rareKindsUsed(view({ chronicle: { factions: { f: {} } } })).chronicle, true);
    assert.deepEqual(rareKindsUsed(view({ atlas: { routes: { r: {} } } })), { chronicle: false, map: true, routes: true });
    assert.deepEqual(rareKindsUsed(view({ atlas: { places: { p: { kind: 'landmark' } } } })), { chronicle: false, map: true, routes: false });
    assert.deepEqual(rareKindsUsed(view({ atlas: { places: { p: { kind: 'ruin', made: 3 } } } })), { chronicle: false, map: true, routes: false }, 'a place the story made');
    const pack = name => (name === 'packs.content' ? [{ from: 'A', to: 'B', km: 10, kind: 'road' }] : []);
    assert.equal(rareKindsUsed(view({}, (name, args) => (args?.kind === 'routes' ? pack(name) : []))).routes, true, 'a pack\'s road');
    assert.deepEqual(rareKindsUsed(view({}, () => { throw new Error('no packs'); })), { chronicle: false, map: false, routes: false });
});

test('opening another chat: the first preview and the first reply carry that chat\'s rules, not those of the chat before', async t => {
    t.mock.method(console, 'warn', () => {});
    const made = async lines => {
        const host = await newHost();
        try {
            await host.send('Go on.', reply('The road bends.', ['~ time June 3, 1200, 08:00 am', ...lines]));
            return structuredClone({ chat: host.ctx.chat, metadata: host.ctx.chatMetadata });
        } finally { host.close(); }
    };
    const chats = { quiet: await made([]), busy: await made(['+ away Ren — scouting the north road', '+ landmark Old Weir | kind: ruin', '+ faction Guild — the guild | area: docks']) };
    const open = (host, name) => {
        host.ctx.chatMetadata = structuredClone(chats[name].metadata);
        return host.st.loadChat(chats[name].chat, name);
    };
    const shown = host => host.turn.previewFit().parts.filter(part => part.place === 'static').map(part => part.text).join('\n\n');
    const written = async host => {
        const before = sent(host, STATIC_KEY).length;
        await host.send('We wait.', 'Nothing stirs.');
        return sent(host, STATIC_KEY)[before];
    };
    // What each chat is told on a page that opened no other.
    const alone = {};
    for (const name of ['quiet', 'busy']) {
        const host = await newHost();
        try { await open(host, name); alone[name] = await written(host); } finally { host.close(); }
    }
    assert.match(alone.busy, /\+ away Name[\s\S]*\+ landmark/);
    assert.doesNotMatch(alone.quiet, /\+ away Name|\+ landmark/);
    for (const [from, to] of [['busy', 'quiet'], ['quiet', 'busy']]) {
        for (const look of [true, false]) {
            const host = await newHost();
            try {
                await open(host, from);
                await written(host);
                await open(host, to);
                if (look) assert.equal(shown(host), alone[to], `${from} to ${to}: the first preview`);
                assert.equal(await written(host), alone[to], `${from} to ${to}: the first reply`);
            } finally { host.close(); }
        }
    }
});

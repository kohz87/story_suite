// Random chats, the world they are told in: the built-in modules on the real test host, a small world pack (a town with two wards, two more
// towns, three measured roads: 10 km a map unit) and a game pack (copper, silver and gold; a calendar). `openWorld` starts a chat or opens a copy of one.
import { createHost } from '../../../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../../../core/modules-list.js';
import { createPeopleAdapter } from '../../../../../modules/people/storysuite-v2.js';

const road = (from, to, km) => ({ from, to, km, kind: 'road' });
const WORLD = {
    id: 'random-world', format: 4, kind: 'world', version: '1.0.0', name: 'Random world', author: 'Tests', description: 'A small world.', requires: { suite: '^0.1' },
    content: {
        placeKinds: { district: 'site' },
        places: [
            { id: 'sails', name: 'Sails', kind: 'town', region: 'Vale', x: 40, y: 40 },
            { id: 'hulkrow', name: 'Sails / Hulkrow', aliases: ['Hulkrow'], kind: 'district', region: 'Vale', x: 40.1, y: 40 },
            { id: 'lockhead', name: 'Sails / Lockhead', aliases: ['Lockhead'], kind: 'district', region: 'Vale', x: 40.1, y: 40.2 },
            { id: 'weir', name: 'Weir', kind: 'town', region: 'Vale', x: 60, y: 40 },
            { id: 'ford', name: 'Ford', kind: 'village', region: 'Hills', x: 40, y: 60 },
        ],
        routes: [road('Sails', 'Weir', 250), road('Sails', 'Ford', 250), road('Weir', 'Ford', 353.55)],
    },
};
const GAME = {
    id: 'random-game', format: 4, kind: 'game', version: '1.0.0', name: 'Random game', author: 'Tests', description: 'Coins.', requires: { suite: '^0.1' },
    content: { currency: { name: 'copper', short: 'c', plural: 'copper', coins: [{ name: 'copper', value: 1 }, { name: 'silver', value: 10 }, { name: 'gold', value: 100 }] } },
};

/** The names the pack gives a point (the map keeps them where the pack says, whatever a line tells). */
export const PACK_PLACES = WORLD.content.places.map(place => place.name);

const clone = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

// The people NPC State knows from the start: the names the lines use, two of them travelling with you.
const BLANK = { trust: 0, affection: 0, desire: 0, tension: 0 };
const person = (id, name, withYou) => ({ id, name, aliases: [], role: 'Ferry hand', keepsakes: [], abilities: [], present: withYou, withYou, relationship: { ...BLANK } });
const PEOPLE = Object.fromEntries([person('npc_sai00001', 'Sai', true), person('npc_mara0001', 'Mara', true), person('npc_joost001', 'Joost', false)].map(each => [each.id, each]));

// NPC State's own part of the page (its lines `~ npc`, meters and per-reply step) joined to the host, over a stand-in for its dossier window.
async function joinPeople(host) {
    const api = { isEnabled: () => true, getNpc: id => (PEOPLE[id] ? clone(PEOPLE[id]) : null), relationshipBaseline: () => ({ ...BLANK }), presentCastHtml: () => '', castEmptyReason: () => ({ text: '' }), fillPresentCast: () => {} };
    const page = { ready: Promise.resolve(host.sdk), sdk: host.sdk };
    const adapter = createPeopleAdapter({
        suiteApi: { npcs: () => Object.values(PEOPLE).map(({ id, name, aliases, present }) => ({ id, name, aliases, present })) },
        delta: () => api, version: 'test', host: () => page, headReply: () => host.store.headIndex(),
        doc: { documentElement: { dataset: {} }, getElementById: () => null, addEventListener() {}, dispatchEvent() { return true; } },
        timers: { setTimeout: () => 0, clearTimeout() {}, setInterval: () => ({ unref() {} }), clearInterval() {} }, logger: { warn() {} }, loadEmptyCast: async () => null,
    });
    adapter.start();
    if (await adapter.settled() !== true) throw new Error('NPC State did not join the test host');
    /** Waits for NPC State's own step after a reply. */
    host.settled = () => adapter.ticked();
    return host;
}

/** A new chat in that world, or (`from`: a host) a copy of that host's chat, metadata and settings opened on a host of its own. */
export async function openWorld(from = null) {
    if (from) {
        const { chat, chatMetadata, extensionSettings } = from.ctx;
        return joinPeople(await createHost({ modules: [...BUILTIN_MODULES], st: { chat: clone(chat), chatMetadata: clone(chatMetadata), extensionSettings: clone(extensionSettings), contextSize: 64000 } }));
    }
    const host = await createHost({ modules: [...BUILTIN_MODULES], st: { contextSize: 64000 } });
    for (const pack of [WORLD, GAME]) {
        const out = await host.packs.packs.install(clone(pack), { origin: `${pack.id}.json` });
        if (!out.ok) throw new Error(`the test's own pack was refused: ${JSON.stringify(out.errors)}`);
    }
    await joinPeople(host);
    const source = host.store.sourceAt(host.store.headIndex());
    const view = { v: 1, order: Object.keys(PEOPLE), npcs: clone(PEOPLE), candidates: [], dismissed: [], userDismissedGroups: [], socialGraph: {}, portraitAssets: {} };
    const wrote = await host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view });
    if (!wrote.ok) throw new Error(`the test's people were refused: ${wrote.message}`);
    return host;
}

// The news suite with people who have goals, and NPC State's own count after each reply: `turn` one more, and everyone in `here` seen at it (in a running
// SillyTavern its runtime writes this once the reply is done; the test host has none). `here`: the ids present, kept until given again.
import assert from 'node:assert/strict';
import { newsSuite } from './news-suite.js';
import { peopleView } from '../../../modules/people/view.js';

const blank = { trust: 0, affection: 0, desire: 0, tension: 0 };
export const person = (name, goal, extra = {}) => ({ id: `npc_${name.toLowerCase()}`, name, aliases: [], present: false, memories: [], memoryStamps: {}, relationship: { ...blank }, goal, ...extra });
export const folk = list => Object.fromEntries(list.map(one => [one.id, one]));

export async function livesSuite({ records = folk([person('Oren', 'copy the old rite'), person('Temiwa', 'find her sister'), person('Kest', 'buy back the mill')]), lives = true, news = false, settings = {}, features = {}, ...rest } = {}) {
    let here = [];
    const s = await newsSuite({ records, news, trust: {}, settings: { 'lives.on': lives, ...settings }, features, ...rest });
    const { host } = s;
    const people = () => host.head().domains.people;
    // The same write NPC State sends after a reply; `edit(npcs)` changes the dossiers first.
    const write = async ({ edit = () => {}, graph = null, count = 1 } = {}) => {
        const slice = structuredClone(people());
        const turn = slice.turn + count;
        const npcs = slice.order.map(id => slice.npcs[id]);
        for (const npc of npcs) { npc.present = here.includes(npc.id); if (npc.present && count) { npc.lastSeenTurn = turn; npc.seenCount = (npc.seenCount ?? 0) + 1; } }
        edit(slice.npcs);
        const source = host.store.sourceAt(host.store.headIndex());
        const view = peopleView({ npcs, candidates: [], dismissed: [], userDismissedGroups: [], socialGraph: graph ?? slice.socialGraph, portraitAssets: {}, turn });
        const out = await host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view });
        assert.equal(out?.ok, true, out?.message);
    };
    /** One reply with `lines`; `who`: the names in it from now on. */
    const reply = async (lines = [], who = null) => { if (who) here = who.map(name => `npc_${name.toLowerCase()}`); await s.say(lines); await write(); };
    /** The next story day, and `days` of them. */
    const pass = (days = 1, who = null) => reply([`~ time +${days}d`], who);
    const lv = () => host.head().domains.lives;
    const drawn = () => Object.values(lv()?.rows ?? {}).map(row => row.person.slice(4)).sort();
    const pulse = () => host.head().domains.director.pulse?.[0]?.results ?? [];
    return { ...s, people, write, reply, pass, lv, drawn, pulse, stand: names => { here = names.map(name => `npc_${name.toLowerCase()}`); } };
}

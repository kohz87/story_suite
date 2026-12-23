// Random chats, the chat told again: a story-only chat with every reply Re-read, oldest first, equals a new chat sent the texts it has now (so a
// middle delete equals the chat played without that reply, once the later replies are read again: until then they keep what they recorded,
// docs/v2/REPLAY.md). A Re-read refused because a later reply stands on what it did ends the comparison at that reply.
import { carriers } from '../oracle.js';
import { canon, firstDiff, rereadAll, retell } from '../retell.js';
import { openWorld } from './world.js';

// What a chat's texts alone decide: the things and the purse (by item, owner and place), and the scene without its rolled weather. The rest holds a
// roll drawn anew (checks, what they teach, the pulse), or is written between replies, which a Re-read does not do again (the day notes, the map's visits).
// `loose`: places by their own name alone, without the town they are filed in (see mapped).
function story(state, loose) {
    const named = name => (loose ? String(name ?? '').split(' / ').at(-1) : name ?? '');
    const { defs = {}, stacks = {}, wallets = {} } = state?.domains?.inventory ?? {};
    const { place = null, present = [], mounts = {} } = state?.domains?.scene ?? {};
    const things = {};
    for (const stack of Object.values(stacks)) { const key = [defs[stack.def]?.name, stack.owner, named(stack.place)].join('|'); things[key] = (things[key] ?? 0) + stack.qty; }
    // (which of two equal pieces a loss takes goes by their ids, drawn anew in a chat told again: the order is no difference)
    return { things: canon(things), coin: wallets.party?.coin ?? 0, place: named(place?.name), present: canon(present), mounts: Object.values(mounts).map(({ name, where, desc = '', was = [] }) => `${name}: ${named(where)} (${desc}; ${was.join(', ')})`).sort() };
}

// The places on the map before a reply. An edited reply keeps the visit its old text led to (a step between replies: atlas.visit) while anything names its
// place, so a later line that names it is no longer about a new spot to file in the town. Where the two maps differ so, only the names are compared.
const mapped = state => Object.values(state?.domains?.atlas?.places ?? {}).map(place => place.name).sort().join();

/** The first difference in words, or ''. */
export async function toldAgain(host) {
    const { copy, refused } = await rereadAll(host.ctx.chat, openWorld);
    let told = null;
    try {
        told = await retell(host.ctx.chat, openWorld);
        for (const index of carriers(host.ctx.chat).filter(at => !refused.length || at < refused[0].index)) {
            const loose = index > 0 && mapped(copy.store.at(index - 1)) !== mapped(told.store.at(index - 1));
            const diff = firstDiff(...[copy, told].map(host => story(host.store.at(index), loose)));
            if (diff) return `reply ${index} ${diff.path}: ${JSON.stringify(diff.live)}, told again ${JSON.stringify(diff.told)}`.slice(0, 800);
        }
        return '';
    } finally {
        copy.close();
        told?.close();
    }
}

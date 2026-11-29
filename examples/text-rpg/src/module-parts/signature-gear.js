// A companion's first join gives them the signature gear of their world pack cast entry (`gear`, the pack's item ids): given, then put on where the slot is free (else carried).
// Only for a reply with the core rule mark `companionGear`, and only while the inventory's gear is on (`gear.view` answers nothing otherwise).
// A command that fails inside the join fails the whole join, so everything a command could refuse is checked here first; a piece that cannot be given goes to a Problems note.
// The pieces are ordinary items (not bound): they wear, break, move and sell, and a story `- item` takes them. A rebuild replays the stored changes and asks nothing.

import { askKnown, tiersOf } from './person-lookup.js';

// The place a pack item's slot word is worn in (an accessory takes either of two).
const PLACES = Object.freeze({
    weapon: ['weapon'], body: ['body'], armour: ['body'], armor: ['body'], 'off-hand': ['off-hand'], offhand: ['off-hand'], shield: ['off-hand'], head: ['head'],
    cloak: ['cloak'], feet: ['feet'], foot: ['feet'], accessory: ['accessory-1', 'accessory-2'], 'accessory-1': ['accessory-1'], 'accessory-2': ['accessory-2'],
});

// The item ids of the cast entry `name` means: the first tier of names that has anyone answers. None when nobody there has gear, or two packs' namesakes differ.
function castGear(query, name) {
    for (const { people, cast } of tiersOf(query, name)) {
        if (!people.length && !cast.length) continue;
        const lists = new Map(cast.filter(entry => Array.isArray(entry.gear) && entry.gear.length).map(entry => [entry.gear.join('\n'), entry.gear]));
        return lists.size === 1 ? [...lists.values()][0] : [];
    }
    return [];
}

const listed = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/**
 * Gives `member` their signature gear inside the join. Returns null when nothing is to be said, else `{ said, gear, problem }`: the receipt's words after
 * "joins the party" (", wearing …" and, for pieces with no free slot, "carrying …"), `{ owner, items }` (null with nothing given) and the Problems note ('' with none).
 */
export function signatureGear(ctx, member) {
    if (ctx.carrier?.rules?.includes('companionGear') !== true || typeof ctx.call !== 'function') return null;
    const query = (what, args) => ctx.query(what, args);
    const view = askKnown(query, 'gear.view', { owner: member.id });
    if (!view) return null;
    const ids = castGear(query, member.name);
    if (!ids.length) return null;
    const stays = why => ({ said: '', gear: null, problem: `${member.name}'s signature gear was not given: ${why}.` });
    const actors = askKnown(query, 'party.actors');
    if (!Array.isArray(actors) || !actors.some(actor => actor?.id === member.id)) return stays('the inventory does not list them in the party');
    const packed = askKnown(query, 'packs.itemDefs', { ids }) ?? [];
    let own = null;
    try { own = ctx.read('inventory')?.defs ?? null; } catch { own = null; }
    const taken = new Set(Object.entries(view.slots ?? {}).filter(([, piece]) => piece?.stack).map(([place]) => place));
    const worn = [], carried = [], notes = [];
    for (const id of ids) {
        // (the chat's own definition wins over the pack's, as the grant takes it: the reader may have changed its slot)
        const def = own?.[id] ?? packed.find(entry => entry?.id === id);
        if (!def?.name) { notes.push(`One of ${member.name}'s pieces (${id}) could not be found in the pack, so it was not given.`); continue; }
        const stack = ctx.call('inventory.grant', { def: packed.find(entry => entry?.id === id) ?? def, qty: 1, owner: member.id })?.data?.stacks?.[0];
        if (!stack) { notes.push(`${member.name}'s ${def.name} could not be given.`); continue; }
        const places = def.kind === 'equipment' ? PLACES[String(def.slot ?? '').trim().toLowerCase()] : null;
        const place = places?.find(key => !taken.has(key));
        if (place) {
            const done = ctx.call('item.equip', { stack, owner: member.id, slot: place });
            taken.add(done?.data?.place ?? place);
            worn.push(def.name);
        } else {
            carried.push(def.name);
            notes.push(`${member.name}'s ${def.name} is carried, not worn: ${places ? 'its slot is taken' : 'it has no slot it can be worn in'}.`);
        }
    }
    const said = [worn.length ? `wearing ${listed(worn)}` : '', carried.length ? `carrying ${listed(carried)}` : ''].filter(Boolean).join('; ');
    const items = [...worn, ...carried];
    return { said: said ? `, ${said}` : '', gear: items.length ? { owner: member.id, items } : null, problem: notes.join(' ') };
}

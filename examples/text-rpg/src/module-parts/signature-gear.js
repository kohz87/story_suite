// A companion's first join gives them the signature gear of their world pack cast entry (`gear`, the pack's item ids): given, then put on where the slot is free (else carried).
// Only for a reply with the core rule mark `companionGear`, and only while the inventory's gear is on (`gear.view` answers nothing otherwise).
// A command that fails inside the join fails the whole join, so everything a command could refuse is checked here first; a piece that cannot be given goes to a Problems note.
// The pieces are ordinary items (not bound): they wear, break, move and sell, and a story `- item` takes them. A rebuild replays the stored changes and asks nothing.

import { askKnown, tiersOf } from './person-lookup.js';

// A name as the inventory takes one (modules/scene cleanName and the inventory's limit; Text RPG imports no core file): no invisible characters or leading article, 1 to 120.
const takes = name => {
    const clean = String(name ?? '').replace(/\p{Cf}+/gu, '').normalize('NFC').replace(/\s+/g, ' ').trim().replace(/^(?:a|an|the|some)\s+/i, '').trim();
    return clean.length > 0 && clean.length <= 120;
};

// The places for the slot word the inventory reads from a piece (`gear.view`'s bag `fits`): an accessory, numbered or not, takes either place, the one it names first.
function placesOf(fits) {
    if (!fits) return null;
    if (!fits.startsWith('accessory')) return [fits];
    return fits === 'accessory-2' ? ['accessory-2', 'accessory-1'] : ['accessory-1', 'accessory-2'];
}

// The cast entry whose gear `name` means, `{ key, gear }`: the first tier of names that has anyone answers. None when nobody there has gear, or two packs' namesakes differ.
function castGear(query, name) {
    for (const { people, cast } of tiersOf(query, name)) {
        if (!people.length && !cast.length) continue;
        const found = new Map(cast.filter(entry => Array.isArray(entry.gear) && entry.gear.length).map(entry => [entry.gear.join('\n'), entry]));
        if (found.size !== 1) return null;
        const [entry] = found.values();
        return { key: `${entry.pack}/${entry.id}`, gear: entry.gear };
    }
    return null;
}

const listed = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/**
 * Gives `member` their signature gear inside the join, once for each cast entry: `members` (the party's) keep the entry they were given as `signature`, so a
 * later join under another of its names gives nothing. Returns null when nothing is to be said, else `{ said, gear, problem }`: the receipt's words after
 * "joins the party" (", wearing …" and, for pieces with no free slot, "carrying …"), `{ owner, items }` (null with nothing given) and the Problems note ('' with none).
 */
export function signatureGear(ctx, member, members = {}) {
    if (ctx.carrier?.rules?.includes('companionGear') !== true || typeof ctx.call !== 'function') return null;
    const query = (what, args) => ctx.query(what, args);
    const view = askKnown(query, 'gear.view', { owner: member.id });
    if (!view) return null;
    const found = castGear(query, member.name);
    if (!found || Object.values(members).some(other => other.signature === found.key)) return null;
    const ids = found.gear;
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
        if (!def) { notes.push(`One of ${member.name}'s pieces (${id}) could not be found in the pack, so it was not given.`); continue; }
        // (the chat's own definition is taken as it is; a new one needs a name the inventory takes, or the grant would refuse the join)
        if (!own?.[id] && !takes(def.name)) { notes.push(`One of ${member.name}'s pieces (${id}) has no name the inventory can take, so it was not given.`); continue; }
        const stack = ctx.call('inventory.grant', { def: packed.find(entry => entry?.id === id) ?? def, qty: 1, owner: member.id })?.data?.stacks?.[0];
        if (!stack) { notes.push(`${member.name}'s ${def.name} could not be given.`); continue; }
        const places = placesOf(query('gear.view', { owner: member.id })?.bag?.find(row => row.stack === stack)?.fits);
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
    if (items.length) member.signature = found.key;
    return { said: said ? `, ${said}` : '', gear: items.length ? { owner: member.id, items } : null, problem: notes.join(' ') };
}

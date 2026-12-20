// The inventory's tail (H22, Bag v4): what you carry with what is in or on each carrier, what is worn, each companion's things, the wallet,
// who is overloaded; what is at each place (an asset, a stabled mount) and what did not fit are optional:
//   Carried (Rav, 32 of 40): Crock of salt and spices, Fresh boar meat; in Leather pack: Brass shears and sewing roll, Oatcake rations ×4
//   Equipped: Coarse dockworker woolens, Horn-nocked yew bow
//   Ys (36 of 150): Herb satchel [her own]; on Brown mare: Saddlebags, Steel hunting arrows ×20
//   (optional) At Bluewatch cottage (not here): Spare bowstrings ×3, Winter cloak
//   Wallet (before this reply): 16 g 5 s 6 c
//   Overloaded: Rav (44 of 40).
// The optional lines are told before the wallet line (`optionalBefore`), as the approved example has them, and dropped first all the same.

import { ownerName } from '../../scene/domains/common.js';
import { oneLine } from '../../../core/text.js';
import { formatWallet } from '../money.js';
import { itemText } from '../validate.js';
import { listItems } from '../queries.js';
import { keepsakePeople } from '../keepsake-people.js';
import { samePlace, namesPlace } from '../reach.js';
import { BAG_PLACE } from '../state.js';
import { carrierOf } from '../carrier-of.js';
import { mountStands, standOf } from '../mount-load.js';
import { condText, owners, promptNote } from './phrases.js';
import { pack } from './packing.js';
import { isSupply } from './supply.js';
import { unchangedSupplyNames, upkeepCue } from './upkeep.js';
import { supplyPhrases } from './supply-line.js';
import { carriedPhrases, keepsakePhrases, placePhrases } from './tail-groups.js';
import { pileKey } from '../pile-key.js';

// Same-named things kept as several stacks (each story line brings its own note) read as one, the count summed: "Wolf-Meat ×4 (two lean haunches; two more)".
// Which ones are alike is pileKey's (../pile-key.js): of equipment, only pieces that are the same in everything. The notes that
// are told (promptNote) and differ are all kept for the phrase (`notes`). Only what is told changes; the stacks stay as they are. `list` is one owner's.
function asOne(list) {
    const out = [], at = new Map();
    for (const item of list) {
        const key = pileKey(item);
        let one = at.get(key);
        if (one) one.qty += item.qty;
        else { one = { ...item, notes: [] }; at.set(key, one); out.push(one); }
        const said = promptNote(item.note).trim();
        if (said && !one.notes.some(note => note.toLowerCase() === said.toLowerCase())) one.notes.push(said);
    }
    return out;
}

// The same for things of several owners left at one place: each owner's apart.
const asOneEach = list => owners(list).flatMap(owner => asOne(list.filter(item => item.owner === owner)));

// The wallet line says it is the purse BEFORE this reply, so a payment the story makes in this reply is not read as already counted.
// (The ask for a coin line is the coin kind's grammar line alone, once.)
export const WALLET_NOTE = 'before this reply';

// The first reply's ask for what the opening says the reader has (the story's macro stays for the host's substitute).
export const FIRST_BAG = 'nothing listed yet. Write + item for each thing the opening says {{user}} has, with | equipped for what is worn.';

const of = load => (load ? ` (${oneLine(String(load.name ?? '')).slice(0, 80)}, ${load.load} of ${load.limit})` : '');

/**
 * The inventory's tail: `{ lines, optional, optionalBefore }` (`optionalBefore`: the wallet line, which the optional lines are told before). Worn things, each companion's line, the wallet and who is overloaded always; your carried
 * things while they fit in `chars` characters (supplies first, with more of their note), the rest in `optional` (dropped first by the host)
 * up to `optionalChars`, after what is at each place; then a count of what is left out. When `days` story days have just passed, the new-day
 * line (the supplies the reply did not change, against the state `before` it) is a required line after your carried things. `loads` is the `inventory.loads` answer (each person's load and
 * limit; without it the lines carry no numbers and companions' things are told as "Carried (name)").
 */
export function inventoryTail(state, { currency, chars, optionalChars, days = 0, before = null, first = false, loads = null }) {
    const inventory = state?.domains?.inventory;
    // What is on a story mount (a stack's `on`): with the party it is told "on <mount>", stabled it is told at the mount's place, not carried.
    const stands = mountStands(state?.domains?.scene, (Array.isArray(loads) ? loads : []).map(row => row.name));
    const standOfRow = row => (typeof row.on === 'string' || row.in ? standOf(inventory, stands, inventory.stacks[row.stack]) : null);
    const everything = listItems(inventory, null, null, true);
    const away = new Map(everything.map(row => [row, standOfRow(row)]).filter(([, stand]) => stand?.withParty === false).map(([row, stand]) => [row.stack, stand]));
    const loaded = new Map(everything.map(row => [row, standOfRow(row)]).filter(([, stand]) => stand?.withParty === true).map(([row, stand]) => [row.stack, stand.name]));
    const items = listItems(inventory).filter(row => !away.has(row.stack));
    const loadOf = owner => (Array.isArray(loads) ? loads.find(row => row.owner === owner) ?? null : null);
    const optional = [];
    // (a carrier worn as your bag is told with what is in it, not as worn)
    const worn = item => item.equipped !== null && !(item.equipped === BAG_PLACE && carrierOf(inventory, inventory.stacks[item.stack]));
    const equipped = owners(items.filter(worn)).map(owner => `Equipped${owner === 'party' ? '' : ` (${ownerName(state, owner)})`}: ${items.filter(item => item.owner === owner && worn(item))
        .map(item => `${itemText(item.name, item.qty)}${condText(item)}`).join(', ')}`);
    const wallets = inventory?.wallets ?? {};
    const purse = [formatWallet(wallets.party, currency)];
    for (const owner of Object.keys(wallets).filter(key => key !== 'party').sort()) {
        if (Object.values(wallets[owner]).some(Boolean)) purse.push(`${ownerName(state, owner)} ${formatWallet(wallets[owner], currency)}`);
    }
    const wallet = `Wallet (${WALLET_NOTE}): ${purse.join('; ')}`;
    // (a name as one line: a persona name with a line break never starts a line of its own here)
    const nameOf = row => oneLine(String(row?.name ?? '')).slice(0, 80);
    const mountOf = row => loaded.get(row.stack) ?? null;
    const over = (Array.isArray(loads) ? loads : []).filter(row => row.encumbered);
    const tail = over.length ? [`Overloaded: ${over.map(row => `${nameOf(row)} (${row.load} of ${row.limit})`).join(', ')}.`] : [];
    // Each companion travelling with you: their keepsakes and what they carry, in one line each.
    const people = keepsakePeople(state);
    const companions = (Array.isArray(loads) ? loads : []).filter(row => row.owner !== 'party').flatMap(row => {
        const theirs = items.filter(item => item.owner === row.owner && !worn(item) && !isSupply(item));
        // (a keepsake the same companion also holds as an item is told once, as the item)
        const held = new Set(items.filter(item => item.owner === row.owner).map(item => item.name.trim().toLowerCase()));
        const keepsakes = (people.find(person => person.id === row.owner)?.keepsakes ?? []).filter(entry => !held.has(String(entry.name).trim().toLowerCase()));
        const phrases = [...keepsakePhrases(keepsakes, row.gender), ...carriedPhrases(inventory, theirs, { asOne, mountOf })];
        return phrases.length ? pack(`${nameOf(row)} (${row.load} of ${row.limit})`, phrases, 1250).lines : [];
    });
    const withYou = new Set((Array.isArray(loads) ? loads : []).map(row => row.owner));
    // The new-day line (required): the supplies told this reply, here, that the latest reply did not already change.
    const here = state?.domains?.scene?.place?.name ?? '';
    const left = everything.map(row => (away.has(row.stack) ? { ...row, place: away.get(row.stack).place, mount: away.get(row.stack).name } : row)).filter(item => item.place !== undefined);
    // The supplies, told once on one line first: yours, in bags, on mounts, each companion's (with the holder) and what is stored where the scene is.
    const hereLeft = left.filter(item => samePlace(here, item.place));
    const supplyRows = [...items.filter(item => !worn(item) && isSupply(item)), ...hereLeft.filter(isSupply)];
    const cue = days > 0 ? upkeepCue(days, unchangedSupplyNames(supplyRows, before, owner => ownerName(state, owner))) : null;
    let room = chars - [...(cue ? [cue] : []), ...equipped, ...companions, wallet, ...tail].reduce((sum, line) => sum + line.length + 1, 0);
    let spare = optionalChars;
    // What is at each place (optional, first): "At North-Mire stable (here): Grey mule, carrying Fishing net".
    for (const place of [...new Set(left.map(item => item.place))].sort()) {
        const here2 = left.filter(item => item.place === place && !supplyRows.includes(item));
        if (!here2.length) continue;
        // (a stabled mount's load is told as the mount carrying it: "Peat handcart, carrying Dried plums ×3")
        const onMounts = [...new Set(here2.filter(item => item.mount && !item.in).map(item => item.mount))].map(name => `${name}, carrying ${placePhrases(inventory, here2.filter(item => item.mount === name), asOneEach).join(' and ')}`);
        const isHere = samePlace(here, place) || (onMounts.length > 0 && namesPlace(place, here));
        const at = pack(`At ${place} (${isHere ? 'here' : 'not here'})`, [...placePhrases(inventory, here2.filter(item => !item.mount), asOneEach), ...onMounts], Math.max(0, spare));
        optional.push(...at.lines);
        spare -= at.used;
    }
    // (a companion's things are told on their own line; someone who left keeps a "Carried (name)" line)
    const carried = items.filter(item => !worn(item) && (item.owner === 'party' || !withYou.has(item.owner)) && !isSupply(item));
    const lines = [];
    let more = 0;
    // (the supplies' notes go before their names do: with no room for the whole line, names alone)
    const ownerLabel = owner => ownerName(state, owner);
    const told = (phrases, label, extra = {}) => {
        const main = pack(label, phrases, Math.max(0, room));
        lines.push(...main.lines);
        room -= main.used;
        const rest = pack(`Also ${extra.also}`, phrases, Math.max(0, spare), main.taken);
        optional.push(...rest.lines);
        spare -= rest.used;
        more += phrases.length - main.taken - rest.taken;
    };
    const full = supplyPhrases(inventory, supplyRows, { asOne, mountOf, ownerLabel });
    const short = supplyPhrases(inventory, supplyRows, { asOne, mountOf, ownerLabel, namesOnly: true });
    if (full.length) told(pack('Supplies', full, Math.max(0, room)).taken < full.length ? short : full, 'Supplies', { also: 'supplies' });
    for (const owner of owners(carried)) {
        const label = owner === 'party' ? `Carried${of(loadOf('party'))}` : `Carried (${ownerName(state, owner)})`;
        told(carriedPhrases(inventory, carried.filter(item => item.owner === owner), { asOne, noteChars: 40, mountOf }), label, { also: 'carried' });
    }
    // (the chat's first reply, with nothing in the bag: the opening's things are asked for once, not "nothing")
    if (!carried.length && !supplyRows.length) lines.push(`Carried${of(loadOf('party'))}: ${first && !items.length ? FIRST_BAG : 'nothing'}`);
    if (more) optional.push(`…and ${more} more item${more === 1 ? '' : 's'}.`);
    return { lines: [...lines, ...(cue ? [cue] : []), ...equipped, ...companions, wallet, ...tail], optional, optionalBefore: wallet };
}

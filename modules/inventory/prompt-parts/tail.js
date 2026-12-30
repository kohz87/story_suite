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
import { itemsTracked } from '../../../core/tracker/switch.js';
import { formatWallet } from '../money.js';
import { itemText } from '../validate.js';
import { listItems } from '../queries.js';
import { keepsakePeople } from '../keepsake-people.js';
import { samePlace } from '../reach.js';
import { sameSpot } from '../near-spot.js';
import { BAG_PLACE } from '../state.js';
import { carrierOf } from '../carrier-of.js';
import { mountStands, standOf } from '../mount-load.js';
import { knownSpots } from '../known-spots.js';
import { condText, owners, promptNote } from './phrases.js';
import { pack } from './packing.js';
import { isSupply } from './supply.js';
import { unchangedSupplyNames, upkeepCue } from './upkeep.js';
import { supplyPhrases } from './supply-line.js';
import { carriedPhrases, keepsakePhrases } from './tail-groups.js';
import { placeParts, baseLines } from './place-lines.js';
import { totalLine } from './bag-total.js';
import { townLoads } from './town-loads.js';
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

// How a companion's own earnings are written (companion-purse.js), told only while someone travels with you: the static coin line has no room for it.
export const PURSE_NOTE = 'a companion\'s own earning or spending: + or - coin 5 | purse: Name';

// The first reply's ask for what the opening says the reader has (the story's macro stays for the host's substitute).
export const FIRST_BAG = 'nothing listed yet. Write + item for each thing the opening says {{user}} has, with | equipped for what is worn.';

const of = load => (load ? ` (${oneLine(String(load.name ?? '')).slice(0, 80)}, ${load.load} of ${load.limit})` : '');

/**
 * The inventory's tail: `{ lines, optional, optionalBefore }` (`optionalBefore`: the wallet line, which the optional lines are told before). Worn things, each companion's line, the wallet and who is overloaded always; your carried
 * things while they fit in `chars` characters (supplies first, with more of their note), the rest in `optional` (dropped first by the host)
 * up to `optionalChars`, after what is at each place; then a count of what is left out. When `days` story days have just passed, the new-day
 * line (the supplies the reply did not change, against the state `before` it) is a required line after your carried things. `loads` is the `inventory.loads` answer (each person's load and
 * limit; without it the lines carry no numbers and companions' things are told as "Carried (name)"); `query(name, args)` answers the host's queries (the packs' places, for where a mount stands).
 */
export function inventoryTail(state, { currency, chars, optionalChars, days = 0, before = null, first = false, lookTellsWorn = false, loads = null, query = null }) {
    const inventory = state?.domains?.inventory;
    // What is on a story mount (a stack's `on`): with the party it is told "on <mount>", stabled it is told at the mount's place, not carried.
    const stands = mountStands(state?.domains?.scene, (Array.isArray(loads) ? loads : []).map(row => row.name), knownSpots(state?.domains ?? {}, query));
    const standOfRow = row => (typeof row.on === 'string' || row.in ? standOf(inventory, stands, inventory.stacks[row.stack]) : null);
    const everything = listItems(inventory, null, null, true);
    const away = new Map(everything.map(row => [row, standOfRow(row)]).filter(([, stand]) => stand?.withParty === false).map(([row, stand]) => [row.stack, stand]));
    const loaded = new Map(everything.map(row => [row, standOfRow(row)]).filter(([, stand]) => stand?.withParty === true).map(([row, stand]) => [row.stack, stand.name]));
    const items = listItems(inventory).filter(row => !away.has(row.stack));
    const loadOf = owner => (Array.isArray(loads) ? loads.find(row => row.owner === owner) ?? null : null);
    const optional = [];
    // (a carrier worn as your bag is told with what is in it, not as worn)
    const worn = item => item.equipped !== null && !(item.equipped === BAG_PLACE && carrierOf(inventory, inventory.stacks[item.stack]));
    const equipped = owners(items.filter(worn)).map(owner => ({ owner, text: `Equipped${owner === 'party' ? '' : ` (${ownerName(state, owner)})`}: ${items.filter(item => item.owner === owner && worn(item))
        .map(item => `${itemText(item.name, item.qty)}${condText(item)}`).join(', ')}` }));
    const wallets = inventory?.wallets ?? {};
    const purse = [formatWallet(wallets.party, currency)];
    for (const owner of Object.keys(wallets).filter(key => key !== 'party').sort()) {
        if (Object.values(wallets[owner]).some(Boolean)) purse.push(`${ownerName(state, owner)} ${formatWallet(wallets[owner], currency)}`);
    }
    const travelling = (Array.isArray(loads) ? loads : []).some(row => row.owner !== 'party');
    const wallet = `Wallet (${WALLET_NOTE}): ${purse.join('; ')}${travelling ? ` (${PURSE_NOTE})` : ''}`;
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
    const hereLeft = left.filter(item => samePlace(here, item.place) || sameSpot(here, item.place));
    // (someone who left keeps a "Carried (name)" line with their food: only the party's and the travellers' are told as supplies, and asked about after a day)
    const inParty = owner => owner === 'party' || !Array.isArray(loads) || withYou.has(owner);
    const supplyRows = [...items.filter(item => !worn(item) && isSupply(item) && inParty(item.owner)), ...hereLeft.filter(isSupply)];
    const cue = days > 0 ? upkeepCue(days, unchangedSupplyNames(supplyRows, inventory, before, owner => ownerName(state, owner)), { told: itemsTracked() }) : null;
    let spare = optionalChars;
    // What a wagon parked elsewhere in the scene's town carries: a line of its own, in the room the bag's own lines leave.
    const parked = townLoads(state, query, left, asOne);
    const parkedRows = new Set(parked.flatMap(row => row.rows));
    // What is at each place (optional, first): "At North-Mire stable (here): Grey mule, carrying Fishing net"; names only in the same town; nothing elsewhere.
    for (const { label, phrases } of placeParts(inventory, left.filter(item => !supplyRows.includes(item) && !parkedRows.has(item)), here, asOneEach)) {
        const at = pack(label, phrases, Math.max(0, spare));
        optional.push(...at.lines);
        spare -= at.used;
    }
    // (a companion's things are told on their own line; someone who left keeps a "Carried (name)" line)
    const carried = items.filter(item => !worn(item) && (item.owner === 'party' || !withYou.has(item.owner)) && !supplyRows.includes(item));
    const ownerLabel = owner => ownerName(state, owner);
    const supplyIn = { asOne, mountOf, ownerLabel };
    const full = supplyPhrases(inventory, supplyRows, supplyIn);
    const short = supplyPhrases(inventory, supplyRows, { ...supplyIn, namesOnly: true });
    // The bag's lines in `room` characters: the Supplies line first (its notes go before its names do), then each owner's Carried; what does not fit goes to
    // the optional lines in `spare`; `spilled`: something is not in the guaranteed lines;
    // `cut`: something is in neither.
    const bag = room0 => {
        const out = { lines: [], optional: [], spilled: false, cut: false };
        let room = room0;
        let left2 = spare;
        const told = (phrases, label, also) => {
            const main = pack(label, phrases, Math.max(0, room));
            out.lines.push(...main.lines);
            room -= main.used;
            const rest = pack(`Also ${also}`, phrases, Math.max(0, left2), main.taken);
            out.optional.push(...rest.lines);
            left2 -= rest.used;
            if (main.taken < phrases.length) out.spilled = true;
            if (main.taken + rest.taken < phrases.length) out.cut = true;
        };
        // (their notes, how much is left, go only when the whole does not fit in the two together, or none of it in the guaranteed lines)
        const taken = pack('Supplies', full, Math.max(0, room)).taken;
        if (full.length) told(taken && taken + pack('Also supplies', full, Math.max(0, left2), taken).taken === full.length ? full : short, 'Supplies', 'supplies');
        for (const owner of owners(carried)) {
            told(carriedPhrases(inventory, carried.filter(item => item.owner === owner), { asOne, noteChars: 40, mountOf }), owner === 'party' ? `Carried${of(loadOf('party'))}` : `Carried (${ownerName(state, owner)})`, 'carried');
        }
        return out;
    };
    // The count for the total line: the other things with the party (yours and your companions', same-named ones joined; not what is worn, and not a bag or mount that holds something).
    const holders = new Set(items.map(item => item.in).filter(Boolean));
    const countOthers = () => {
        const rows = items.filter(item => !worn(item) && !isSupply(item) && (item.owner === 'party' || withYou.has(item.owner)) && !holders.has(item.stack));
        return owners(rows).reduce((sum, owner) => sum + asOne(rows.filter(row => row.owner === owner)).length, 0);
    };
    const size = list => list.reduce((sum, line) => sum + line.length + 1, 0);
    const others = [...(cue ? [cue] : []), ...companions, wallet, ...tail];
    let equippedLines = equipped.map(row => row.text);
    let run = bag(chars - size([...others, ...equippedLines]));
    // Short of room: your own Equipped line goes first, while the "Your look" line lists what is worn; then the total says the rest is still there.
    if (run.spilled && lookTellsWorn && equipped.some(row => row.owner === 'party')) {
        equippedLines = equipped.filter(row => row.owner !== 'party').map(row => row.text);
        run = bag(chars - size([...others, ...equippedLines]));
    }
    let total = null;
    if (run.cut) {
        total = totalLine(supplyPhrases(inventory, supplyRows.filter(row => row.place === undefined), supplyIn).length, countOthers());
        if (total) run = bag(chars - size([...others, ...equippedLines, total]));
    }
    optional.push(...run.optional);
    const lines = [...run.lines];
    // (the chat's first reply, with nothing in the bag: the opening's things are asked for once, not "nothing")
    if (!carried.length && !supplyRows.length) lines.push(`Carried${of(loadOf('party'))}: ${first && !items.length ? FIRST_BAG : 'nothing'}`);
    let free = chars - size([...others, ...equippedLines, ...(total ? [total] : []), ...lines]);
    let room = spare - size(run.optional);
    for (const load of parked) {
        const main = load.line(free);
        const line = main ?? load.line(room);
        if (line === null) continue;
        (main === null ? optional : lines).push(line);
        if (main === null) room -= line.length + 1; else free -= line.length + 1;
    }
    // (the reader's bases away from here: after the here-lines, last, so they are cut first; in what the Also lines left of the inventory's own room)
    for (const line of baseLines(left.filter(item => !supplyRows.includes(item) && !parkedRows.has(item)), here, inventory?.bases, asOneEach)) {
        if (line.length + 1 > room) break;
        optional.push(line);
        room -= line.length + 1;
    }
    return { lines: [...lines, ...(total ? [total] : []), ...(cue ? [cue] : []), ...equippedLines, ...companions, wallet, ...tail], optional, optionalBefore: wallet };
}

// The inventory's tail: what is worn, the wallet and the carried items that fit.

import { ownerName } from '../../scene/domains/common.js';
import { formatWallet } from '../money.js';
import { itemText } from '../validate.js';
import { listItems } from '../queries.js';
import { condText, itemPhrase, owners, promptNote } from './phrases.js';
import { pack } from './packing.js';
import { isSupply, upkeepCue } from './supply.js';

// "Wool blanket ×2 (at Stray Oar)" for each stack left at a place, the places in name order.
const leftLines = (inventory, gear) => listItems(inventory, null, null, false, null, true).filter(item => item.place !== undefined)
    .sort((a, b) => (a.place < b.place ? -1 : a.place > b.place ? 1 : 0))
    .map(item => `${itemText(item.name, item.qty)}${condText(item, gear)} (at ${item.place})`);

// Same-named things kept as several stacks (each story line brings its own note) read as one, the count summed: "Wolf-Meat ×4 (two lean haunches; two more)".
// Only stacks of one kind, key items apart from the rest, never equipment (each piece is its own); with gear on, a different condition stays apart. The notes that
// are told (promptNote) and differ are all kept for the phrase (`notes`). Only what is told changes; the stacks stay as they are. `list` is one owner's.
function asOne(list, gear) {
    const out = [], at = new Map();
    for (const item of list) {
        if (item.kind === 'equipment') { out.push(item); continue; }
        const key = JSON.stringify([item.kind, item.key === true, String(item.name).trim().toLowerCase(), condText(item, gear)]);
        let one = at.get(key);
        if (one) one.qty += item.qty;
        else { one = { ...item, notes: [] }; at.set(key, one); out.push(one); }
        const said = promptNote(item.note).trim();
        if (said && !one.notes.some(note => note.toLowerCase() === said.toLowerCase())) one.notes.push(said);
    }
    return out;
}

// The wallet line says it is the purse BEFORE this reply, so a payment the story makes in this reply is not read as already counted.
// (The ask for a coin line is the coin kind's grammar line alone, once.)
export const WALLET_NOTE = 'before this reply';

/**
 * The inventory's tail: what is worn and the wallet always; carried items in `lines` while
 * they fit in `chars` characters, the rest in `optional` (dropped first by the host) up to
 * `optionalChars`, then a count of what is left out. Supplies have lines of their own for each owner, packed before any Carried
 * line, and keep more of their note. When `days`
 * story days have just passed and the inventory holds a supply, the upkeep line is the first optional one.
 */
export function inventoryTail(state, { currency, chars, optionalChars, gear = false, days = 0 }) {
    const inventory = state?.domains?.inventory;
    const items = listItems(inventory);
    const lines = [];
    const cue = days > 0 && items.some(item => isSupply(item, gear)) ? upkeepCue(days) : null;
    const optional = cue ? [cue] : [];
    for (const owner of owners(items.filter(item => item.equipped !== null))) {
        const worn = items.filter(item => item.owner === owner && item.equipped !== null)
            .map(item => `${itemText(item.name, item.qty)}${condText(item, gear)} [${item.equipped}]`);
        lines.push(`Equipped${owner === 'party' ? '' : ` (${ownerName(state, owner)})`}: ${worn.join(', ')}`);
    }
    const wallets = inventory?.wallets ?? {};
    const purse = [formatWallet(wallets.party, currency)];
    for (const owner of Object.keys(wallets).filter(key => key !== 'party').sort()) {
        if (Object.values(wallets[owner]).some(Boolean)) purse.push(`${ownerName(state, owner)} ${formatWallet(wallets[owner], currency)}`);
    }
    lines.push(`Wallet (${WALLET_NOTE}): ${purse.join('; ')}`);
    const carried = items.filter(item => item.equipped === null);
    // What was left somewhere is told while there is room, so the story can have it picked up again.
    const away = leftLines(inventory, gear);
    if (!carried.length) {
        lines.push('Carried: nothing');
        return { lines, optional: [...optional, ...pack('Left behind', away, Math.max(0, optionalChars)).lines] };
    }
    let room = chars - lines.reduce((sum, line) => sum + line.length + 1, 0);
    let spare = optionalChars - (cue ? cue.length + 1 : 0);
    let left = 0;
    const supplies = carried.filter(item => isSupply(item, gear));
    const groups = [
        { name: 'Supplies', noteChars: 80, list: supplies },
        { name: 'Carried', noteChars: 40, list: carried.filter(item => !supplies.includes(item)) },
    ];
    for (const { name, noteChars, list } of groups) {
        for (const owner of owners(list)) {
            const label = owner === 'party' ? name : `${name} (${ownerName(state, owner)})`;
            const phrases = asOne(list.filter(item => item.owner === owner), gear).map(item => itemPhrase(item, gear, noteChars));
            const main = pack(label, phrases, Math.max(0, room));
            lines.push(...main.lines);
            room -= main.used;
            const more = pack(`Also ${label.toLowerCase()}`, phrases.slice(main.taken), Math.max(0, spare));
            optional.push(...more.lines);
            spare -= more.used;
            left += phrases.length - main.taken - more.taken;
        }
    }
    if (left) optional.push(`…and ${left} more item${left === 1 ? '' : 's'}.`);
    if (away.length) optional.push(...pack('Left behind', away, Math.max(0, spare)).lines);
    return { lines, optional };
}

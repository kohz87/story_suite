// The pieces a companion holds, read from their NPC State keepsakes (B3, bag-engine item 6). A keepsake's rarity is the last of its description's
// parts that is one word and a rarity word (gear's synonyms too: "fine" is uncommon), so "a fine bow" says nothing, and "fine, worn" says uncommon.
// Its condition is its worn word (keepsake-give.js keepsakeCond) and its slot is the slot its name reads as. Pure.

import { gearRarityOf } from './gear/stats-parts/rarity.js';
import { gearSlotOf } from './gear/stats-parts/slots.js';
import { words } from './gear/stats-parts/shared-words.js';
import { keepsakeCond } from './keepsake-give.js';

/** The rarity a keepsake's description says (its last one-word part that is a rarity word), or common when it says none. */
export function rarityOfKeepsake(keepsake) {
    const parts = String(keepsake?.description ?? '').split(',').map(part => part.trim()).filter(part => words(part).length === 1);
    return parts.map(part => gearRarityOf(part)).filter(Boolean).at(-1) ?? 'common';
}

/** The keepsakes as pieces for `tryGearOf`: `{ stack: null, name, rarity, cond, slot }`, one per keepsake with a name. */
export function piecesOfKeepsakes(keepsakes) {
    return (Array.isArray(keepsakes) ? keepsakes : [])
        .filter(keepsake => keepsake && typeof keepsake.name === 'string' && keepsake.name.trim() !== '')
        .map(keepsake => ({
            stack: null, name: keepsake.name, rarity: rarityOfKeepsake(keepsake), cond: keepsakeCond(keepsake), slot: gearSlotOf(null, keepsake.name),
        }));
}

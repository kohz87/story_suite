// Giving a companion one of your items (B2, bag-engine item 3). The item becomes their NPC State keepsake, `{ name, description }` (name
// 60 characters, description 200), and taking it back turns it into your stack again. The description carries the item's own words, its
// rarity when it is not common, and its condition word when it is not good (a keepsake "Yew bow" as "rare, scuffed"). Pure.

import { cleanDesc } from './desc.js';
import { CONDITION, condWord } from './gear/conditions-parts/words.js';
import { COND_MAX } from './state.js';

export const KEEPSAKE_MAX = 12;
const NAME_MAX = 60;
const DESC_MAX = 200;
const WEAR_WORDS = ['broken', 'torn', 'worn'];

const cut = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** The keepsake an item becomes when given: `{ name, description }`, its condition `cond` (0…100, as condOf reads it). */
export function keepsakeOf(def, cond = COND_MAX) {
    const after = [def?.rarity && def.rarity !== 'common' ? def.rarity : null, condWord(cond) !== 'good' ? condWord(cond) : null].filter(Boolean).join(', ');
    // (a long description gives way, never the rarity or the condition word: taking it back reads those)
    const own = cut(cleanDesc(def?.desc), DESC_MAX - (after ? after.length + 2 : 0));
    return { name: cut(def?.name, NAME_MAX), description: [own, after].filter(Boolean).join(', ') };
}

const partsOf = keepsake => String(keepsake?.description ?? '').split(',').map(part => part.trim().toLowerCase());

/** The condition a keepsake's description says: its last comma part when that part is only a worn, torn or broken word (prose that merely
 * uses the word, "a worn satchel", says nothing), at that word's lowest value; Good (100) when it says none. */
export function keepsakeCond(keepsake) {
    const word = partsOf(keepsake).at(-1);
    return WEAR_WORDS.includes(word) ? CONDITION[word].min : COND_MAX;
}

/** Whether one more keepsake fits a person's list (at most KEEPSAKE_MAX). */
export function keepsakeRoom(keepsakes) {
    return Array.isArray(keepsakes) && keepsakes.length < KEEPSAKE_MAX;
}

// The gear a try is made for (B3, bag-engine item 6): the piece a person has that a skill's try is made for, and that piece's rarity. The checks
// module turns the rarity into a bonus with its own table (its settings), so this only says which piece and which rarity. A piece is made for a
// try when one of its name's words is one of the try's words (singular and lower case: "Longbow" is made for ["longbow"]); a broken piece is not.
// Pure: the caller reads the pieces, { stack, name, rarity, cond, slot }.

import { GEAR } from './gear/stats.js';
import { words, singular } from './gear/stats-parts/shared-words.js';
import { condWord } from './gear/conditions-parts/words.js';

const RARITIES = Object.keys(GEAR.budget);

/** The words a try's gear is matched by: the words of the text (or of each text in a list), singular, lower case, without repeats. */
export function tryWordsOf(text) {
    const said = Array.isArray(text) ? text.flatMap(one => words(one)) : words(text);
    return [...new Set(said.map(singular))];
}

/**
 * The piece made for the try, and its rarity: `{ made: true, rarity, item: { stack, name, slot } }` for the first piece (in the order given) whose
 * name has one of `tryWords` and that is not broken; a rarity the piece has none of reads as common. `{ made: false, rarity: null, item: null }` when none does.
 */
export function tryGearOf(pieces, tryWords) {
    const want = new Set(tryWordsOf(tryWords));
    const hit = (Array.isArray(pieces) ? pieces : []).find(piece => piece && condWord(piece.cond) !== 'broken'
        && words(piece.name).map(singular).some(word => want.has(word)));
    if (!hit) return { made: false, rarity: null, item: null };
    return {
        made: true,
        rarity: RARITIES.includes(hit.rarity) ? hit.rarity : 'common',
        item: { stack: hit.stack ?? null, name: hit.name, slot: hit.slot ?? null },
    };
}

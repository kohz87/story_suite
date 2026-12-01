// The gear a try is made for (B3, bag-engine item 6): the piece a person has that a skill's try is made for, and that piece's rarity. The checks
// module turns the rarity into a bonus with its own table (its settings), so this only says which piece and which rarity. A piece is made for a
// try when one of its name's words is one of the try's words (singular and lower case: "Longbow" is made for ["longbow"]; function words never are, and a skill brings its things, Archery its bows); a broken piece is not.
// Pure: the caller reads the pieces, { stack, name, rarity, cond, slot }.

import { GEAR } from './gear/stats.js';
import { words, singular } from './gear/stats-parts/shared-words.js';
import { condWord } from './gear/conditions-parts/words.js';

const RARITIES = GEAR.rarities;
// Function words never name a piece ("talk the guard out of it" must not match a "Cloak of the Night"), and a skill brings the things it is done with.
const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'onto', 'over', 'out', 'off', 'up', 'down', 'it', 'its', 'and', 'or', 'his', 'her', 'their', 'your', 'my', 'our', 'past', 'through', 'is', 'be', 'as']);
const SKILL_THINGS = Object.freeze({
    archery: ['bow', 'crossbow', 'longbow', 'arrow', 'quiver'], marksmanship: ['bow', 'crossbow', 'sling', 'pistol', 'rifle'],
    swordsmanship: ['sword', 'blade', 'saber', 'rapier'], fencing: ['sword', 'blade', 'rapier'], melee: ['sword', 'axe', 'mace', 'spear', 'blade'],
    lockpicking: ['lockpick', 'pick', 'tool'], stealth: ['cloak', 'boot'], alchemy: ['flask', 'vial', 'alembic'], healing: ['kit', 'herb', 'salve'],
});

/** The words a try's gear is matched by: the words of the text (or of each text in a list), singular, lower case, without repeats. */
export function tryWordsOf(text) {
    const said = (Array.isArray(text) ? text.flatMap(one => words(one)) : words(text)).map(singular).filter(word => !STOP.has(word));
    return [...new Set([...said, ...said.flatMap(word => SKILL_THINGS[word] ?? [])])];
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

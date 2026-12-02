// The rarity and condition words a keepsake's description names, for the narrator's keepsake list ("Yew bow (rare, worn)"). A word counts
// only as a whole comma part: prose that uses the word ("a worn satchel") says nothing. The words are the ones the Bag writes into a
// keepsake's description (modules/inventory/keepsake-give.js); tests/people/keepsake-names.test.js pins them to the Bag's own lists. Pure.

// The rarities the narrator is told about, least first. Common is the default and is not named.
export const MARK_RARITIES = Object.freeze(['uncommon', 'rare', 'epic', 'legendary']);
// The condition words the narrator is told about. Good is the default and is not named.
export const MARK_CONDITIONS = Object.freeze(['worn', 'torn', 'broken']);

const MARK_WORDS = new Set([...MARK_RARITIES, ...MARK_CONDITIONS]);

/** The marks a keepsake's description names, in the order the description gives them, each once; [] when it names none. */
export function keepsakeMarks(keepsake) {
    const parts = String(keepsake?.description ?? '').split(',').map(part => part.trim().toLowerCase());
    return [...new Set(parts.filter(part => MARK_WORDS.has(part)))];
}

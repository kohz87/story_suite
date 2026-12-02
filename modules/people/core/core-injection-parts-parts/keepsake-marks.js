// The rarity and condition words a keepsake's description names, for the narrator's keepsake list ("Yew bow (rare, worn)"), and the strip of that bracket from a written name. A word counts
// only as a whole comma part: prose that uses the word ("a worn satchel") says nothing. The words are the ones the Bag writes into a
// keepsake's description (modules/inventory/keepsake-give.js); tests/people/keepsake-marks-bag.test.js pins them to the Bag's own lists. Pure.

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

/** A written keepsake name without the bracket of marks the narrator was shown after it ("Yew bow (rare, worn)" → "Yew bow"); a bracket holding any other word stays. */
export function stripKeepsakeMarks(name) {
    const text = String(name ?? '');
    const m = /^(.*\S)\s*\(([^()]*)\)$/.exec(text.trim());
    const parts = m ? m[2].split(',').map(part => part.trim().toLowerCase()) : [];
    return m && parts.length && parts.every(part => MARK_WORDS.has(part)) ? m[1] : text.trim();
}

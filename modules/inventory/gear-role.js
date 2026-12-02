// What a piece of Equipment is by its name (H26, no slots): armour, a shield, or neither. Whole words only, a plural s allowed. Armour is a name
// with one of ARMOUR's words anywhere ("Gambeson", "Steel breastplate"); or "armour", "armor" or "mail" as the thing itself: the last word, or
// before a garment word, "of" or "with" ("Boiled leather armour", "Mail shirt", not "Armour polish"); or plate as armour ("Full plate", "Half plate",
// "Plate harness", "Coat of plates", not "Pewter plate"); or chain, scale, leather, studded, padded, quilted or armoured before a garment word
// ("Chain shirt", "Leather jerkin", not "Iron chain"); or leather worked into armour as the last words ("Studded leather", "Boiled leather").
// A shield is a name with "shield" or "buckler" as the thing itself (the last word, or before "of" or "with"), and is never armour. Only the name's head
// is read: what follows a bracket, a comma, a semicolon or a spaced dash describes it ("Leather armour (patched)", "Old shield, cracked"). Plate
// alone ("Plate") is armour. Pure.

import { words, singular } from './gear/stats-parts/shared-words.js';

/** The words that make a name armour wherever they stand. */
export const ARMOUR = Object.freeze(['chainmail', 'ringmail', 'platemail', 'scalemail', 'brigandine', 'gambeson', 'aketon', 'cuirass',
    'hauberk', 'haubergeon', 'breastplate', 'byrnie', 'lamellar']);
/** The words that make a name a shield when they name the thing itself. */
export const SHIELD = Object.freeze(['shield', 'buckler']);

const strong = new Set(ARMOUR);
const shields = new Set(SHIELD);
const heads = new Set(['armour', 'armor', 'mail']);
const paired = new Set(['chain', 'scale', 'leather', 'studded', 'padded', 'quilted', 'armoured', 'armored', 'plate']);
const garments = new Set(['shirt', 'coat', 'jerkin', 'harness', 'vest']);
const plateKinds = new Set(['full', 'half']);
const worked = new Set(['studded', 'boiled', 'hardened']);

// (the word names the thing itself: it is the last word, or "of" or "with" follows it, "Shield of the north", "Armour with a sigil")
const followers = new Set(['of', 'with']);
const isThing = (said, at) => at === said.length - 1 || followers.has(said[at + 1]);
const before = (said, at) => said[at - 1];

function isArmour(said) {
    return said.some((word, at) => strong.has(word)
        || (heads.has(word) && (isThing(said, at) || garments.has(said[at + 1])))
        || (paired.has(word) && garments.has(said[at + 1]))
        || (word === 'plate' && (said.length === 1 || plateKinds.has(before(said, at)) || (before(said, at) === 'of' && (garments.has(said[at - 2]) || said[at - 2] === 'suit'))))
        || (word === 'leather' && at === said.length - 1 && worked.has(before(said, at))));
}

// (the name before its first bracket, comma, semicolon or spaced dash; the whole name when that leaves no word)
function headOf(name) {
    const text = String(name ?? '');
    const head = words(text.split(/[([{,;]|\s[-\u2013\u2014]\s/)[0]);
    return (head.length ? head : words(text)).map(singular);
}

/** `'shield'`, `'armour'` or null for a piece's name. */
export function gearRoleOf(name) {
    const said = headOf(name);
    if (said.some((word, at) => shields.has(word) && isThing(said, at))) return 'shield';
    return isArmour(said) ? 'armour' : null;
}

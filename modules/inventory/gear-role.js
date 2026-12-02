// What a piece of Equipment is by its name (H26, no slots): armour, a shield, or neither. Armour is a name with one of ARMOUR's words
// ("Boiled leather armour", "Mail shirt", "Gambeson") or one of PAIRED's words before a garment word ("Chain shirt", "Scale coat",
// "Leather jerkin"); a shield is a name with "shield" or "buckler". A shield is never armour. Whole words only, a plural s allowed. Pure.

import { words, singular } from './gear/stats-parts/shared-words.js';

/** The words that make a name armour wherever they stand. */
export const ARMOUR = Object.freeze(['armour', 'armor', 'mail', 'chainmail', 'ringmail', 'platemail', 'scalemail', 'brigandine', 'gambeson',
    'aketon', 'cuirass', 'hauberk', 'haubergeon', 'breastplate', 'byrnie', 'lamellar', 'plate']);
/** The words that make a name armour only before a garment word (GARMENT): "Chain shirt", not "Iron chain". */
export const PAIRED = Object.freeze(['chain', 'scale', 'leather', 'studded', 'padded', 'quilted']);
const GARMENT = new Set(['shirt', 'coat', 'jerkin', 'harness', 'vest']);
/** The words that make a name a shield. */
export const SHIELD = Object.freeze(['shield', 'buckler']);

const armourWords = new Set(ARMOUR);
const pairedWords = new Set(PAIRED);
const shieldWords = new Set(SHIELD);

/** `'shield'`, `'armour'` or null for a piece's name. */
export function gearRoleOf(name) {
    const said = words(name).map(singular);
    if (said.some(word => shieldWords.has(word))) return 'shield';
    if (said.some(word => armourWords.has(word))) return 'armour';
    if (said.some((word, at) => pairedWords.has(word) && GARMENT.has(said[at + 1]))) return 'armour';
    return null;
}

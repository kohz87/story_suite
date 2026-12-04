// Checks the shape of the people slice's `condition` (companions' wounds and strain, ../condition-people.js): the wound and strain counts by npc_
// id, and the shield turns. A count may pass its track's ends after a replay without a deleted reply (it reads as the end), so only its type and a
// wide range are checked. Pure.

const MAX_RAW_STEP = 1000;
const PARTS = ['wounds', 'strain', 'shields'];
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const countsSound = (map, key) => isObject(map) && Object.values(map).every(held => isObject(held) && Number.isSafeInteger(held[key]) && Math.abs(held[key]) <= MAX_RAW_STEP);

/** The problems with `condition` (none when it is not there). */
export function conditionStoreProblems(condition) {
    if (condition === undefined) return [];
    const sound = isObject(condition) && Object.keys(condition).every(key => PARTS.includes(key))
        && countsSound(condition.wounds, 'wounds') && countsSound(condition.strain, 'strain') && isObject(condition.shields);
    return sound ? [] : ['The people condition is not { wounds, strain, shields }.'];
}

/** The problems with `skillGain` ("<id> <ability>" → the points practice added; none when it is not there). */
export function skillGainProblems(gain) {
    if (gain === undefined) return [];
    const sound = isObject(gain) && Object.values(gain).every(points => Number.isSafeInteger(points) && points >= 0);
    return sound ? [] : ['The people skillGain is not a map of whole points.'];
}

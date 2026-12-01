// Gear, the inventory side (docs/v2/GEAR.md). This path keeps every public export;
// the rules live in gear/stats.js (slots, rarity, soak and weight), gear/carry.js (mounts and load bands),
// gear/views.js (the gear query answers) and gear/conditions.js (wear words and prices). Pure.
// Public face: re-exports its parts.

export { GEAR, gearStatKey, slotWordOf, placeOf, gearSlotOf } from './gear-parts/stats-slots.js';
export { gearRarityOf } from './gear-parts/stats-rarity.js';
export { gearDefine, handDef } from './gear/stats.js';
export { KIND_CARRY, OTHER_CARRY, kindCarry } from './gear-parts/carry-mounts.js';
export { travelsWith, atLimit, loadLevel } from './gear-parts/carry-load.js';
export { gearAnswer, gearView } from './gear-parts/views-answers.js';
export { soakFor, soakCap, packSoak, soakTotal, soakRecord } from './gear-parts/views-soak.js';
export { weightFor, defaultWeight, packWeight } from './gear/stats.js';
export { createGearQueries } from './gear-parts/views-queries.js';
export { CONDITION, condWord, condMark, valueByCond } from './gear-parts/conditions-words.js';
export { stepDown, stepUp } from './gear-parts/conditions-steps.js';

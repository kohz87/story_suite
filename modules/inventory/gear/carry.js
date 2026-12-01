// Gear's carry rules: what a mount or cart carries, whether it travels with the party, and the load bands.
// Public face: re-exports its parts.

export { KIND_CARRY, OTHER_CARRY, kindCarry } from './carry-parts/mount-kinds.js';
export { travelsWith } from './carry-parts/mount-travel.js';
export { atLimit, loadLevel } from './carry-parts/load.js';

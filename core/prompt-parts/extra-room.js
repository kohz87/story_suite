// How many extra tokens a section may ask for at this reply's note size: half of what the note has above 3,000 tokens, at most 1,000.

const FREE = 3000;
const MOST = 1000;

/** The extra tokens a module's tail may ask for when the note has `total` tokens of room (0 at 3,000 or below, and for anything that is not a count). */
export function extraRoom(total) {
    return Number.isFinite(total) ? Math.min(MOST, Math.max(0, Math.floor((total - FREE) / 2))) : 0;
}

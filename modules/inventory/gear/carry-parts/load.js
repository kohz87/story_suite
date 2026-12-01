// The encumbered and load-band tests.

/** Encumbered: carrying something and at or over the capacity (100 % and more, as approved; an empty load is never encumbered). */
export const atLimit = (load, capacity) => load > 0 && load >= capacity;

/** The load bands of the Carry card: `over` (red, "Encumbered") from 100 % (the same test as the encumbered condition), `heavy` (yellow) from 80 % to below 100 %. */
export function loadLevel(load, capacity) {
    if (atLimit(load, capacity)) return 'over';
    return capacity > 0 && load * 5 >= capacity * 4 ? 'heavy' : 'normal';
}

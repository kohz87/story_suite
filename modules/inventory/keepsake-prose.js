// The item's own words inside a keepsake's description (B2 fix): `keepsakeOf` (keepsake-give.js) appends the rarity and the condition word as comma
// parts, so taking an item back takes them off again before the rest becomes the item's description. Pure.

import { GEAR } from './gear/stats.js';

const GIVEN_WORDS = new Set(['broken', 'torn', 'worn', ...GEAR.rarities]);

/** The description of `keepsake` less the rarity and condition parts `keepsakeOf` appended ('' when only those are left). */
export function keepsakeProse(keepsake) {
    const parts = String(keepsake?.description ?? '').split(',').map(part => part.trim());
    while (parts.length > 1 && GIVEN_WORDS.has(parts.at(-1).toLowerCase())) parts.pop();
    return GIVEN_WORDS.has(parts[0]?.toLowerCase()) && parts.length === 1 ? '' : parts.join(', ');
}

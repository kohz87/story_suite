// An item's rarity in the Bag text (H26): written in brackets at the end of its name, "Horn-nocked yew bow (uncommon)", one of the five
// rarities in any case; any other bracket stays part of the name ("Cloak (of the night)"). A name with none keeps the rarity it has. Pure.

import { RARITIES } from './state.js';

const RARITY_END = new RegExp(`^(.*?)\\s*\\((${RARITIES.join('|')})\\)$`, 'i');

/** A written name → `{ name, rarity }`: the rarity in brackets at its end (lower case), or null when it names none. */
export function rarityOfName(written) {
  const name = String(written ?? '').replace(/\s+/g, ' ').trim();
  const found = RARITY_END.exec(name);
  return found && found[1] ? { name: found[1], rarity: found[2].toLowerCase() } : { name, rarity: null };
}

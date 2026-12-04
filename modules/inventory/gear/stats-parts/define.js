// Gives a story-made item its slot, rarity and soak from what its line says, within the rarity ceiling.

import { GEAR } from './constants.js';
import { gearSlotOf } from './slots.js';
import { gearRarityOf } from './rarity.js';
import { soakCap } from './soak.js';

const RANK = GEAR.rarities;

/**
 * What a story-made item gets (the `item.define` step): its `slot` (only while it has none), `rarity` (only when the line names one) and `soak`
 * (`soak: N`, held to the slot's cap). Other numbers on the line are never read. A rarity word reaches `epic` at most unless `allowLegendary`
 * (the same reply completed a quest or won a hard fight, or a module's reward) and to `ceiling` (the place's `loot.maxRarity`). A slot makes plain goods equipment.
 */
export function gearDefine(def, said = {}, { allowLegendary = false, ceiling = null, onHeld = null } = {}) {
    if (!def || typeof def !== 'object') return def;
    if (def.slot === null || def.slot === undefined) {
        const slot = gearSlotOf(said.slot ?? said.kind, def.name);
        if (slot) {
            def.slot = slot;
            if (def.kind === 'goods') def.kind = 'equipment';
        }
    }
    const rarity = gearRarityOf(said.rarity);
    if (rarity) {
        // The ceiling: epic for the story's own words (legendary only when earned), lowered further by the place's `loot.maxRarity`.
        // (`allowLegendary` and `ceiling` may be functions: they are asked only when a line names a rarity)
        const earned = typeof allowLegendary === 'function' ? allowLegendary() === true : allowLegendary === true;
        const limit = typeof ceiling === 'function' ? ceiling() : ceiling;
        let top = earned ? 'legendary' : GEAR.storyRarityMax;
        if (RANK.includes(limit) && RANK.indexOf(limit) < RANK.indexOf(top)) top = limit;
        def.rarity = RANK.indexOf(rarity) > RANK.indexOf(top) ? top : rarity;
        if (def.rarity !== rarity) onHeld?.(rarity, def.rarity);
    }
    // The soak a line names (`| soak: 2`): a whole number held to the slot's cap (body 2, off-hand 2, head 1, the rest none), so a line cannot mint it.
    const asked = Number(/^\s*\+?(\d{1,3})\s*$/.exec(String(said.soak ?? ''))?.[1]);
    const soak = def.slot ? Math.min(asked, soakCap(def.slot)) : 0;
    if (soak > 0) def.soak = soak;
    return def;
}

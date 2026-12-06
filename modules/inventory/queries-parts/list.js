// The inventory's stacks joined with their defs as one sorted list.

import { valueByCond, handDef } from '../gear.js';
import { KIND_ORDER, condOf, COND_MAX, packCarry } from '../state.js';
import { rowDesc } from '../desc.js';
import { holderOf } from '../container-holder.js';

// One collator for the list's name order (what `a.localeCompare(b, 'en', { numeric: true })` gives, without building one per comparison).
const byName = new Intl.Collator('en', { numeric: true });

const ownerRank = owner => (owner === 'party' ? 0 : 1);
const kindRank = kind => (KIND_ORDER.includes(kind) ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length);

/** The carried stacks joined with their defs, the party's first, then by kind, name and ID. `left`: those left at a place too. */
export function listItems(inventory, owner = null, nameOf = null, left = false) {
    const defs = inventory?.defs ?? {};
    return Object.values(inventory?.stacks ?? {})
        .filter(stack => defs[stack.def] && (owner === null || stack.owner === owner) && (left || stack.place === undefined))
        .map(stack => {
            const def = defs[stack.def];
            return {
                stack: stack.id, def: def.id, name: def.name, kind: def.kind, rarity: def.rarity,
                // A price is the value by condition (gear.js valueByCond); `baseValue` is the def's own.
                value: valueByCond(def.value, condOf(stack, inventory)), baseValue: def.value,
                desc: rowDesc(def),
                ...(holderOf(inventory, stack) ? { in: holderOf(inventory, stack) } : {}), ...(stack.place !== undefined ? { place: stack.place } : {}), ...(typeof stack.on === 'string' ? { on: stack.on } : {}),
                slot: def.slot, qty: stack.qty, owner: stack.owner, equipped: stack.equipped, ...(stack.equipped !== null ? { equippedBy: stack.owner } : {}), note: stack.note, from: stack.from,
                ...(condOf(stack, inventory) < COND_MAX ? { cond: condOf(stack, inventory) } : {}),
                ...(stack.key === true ? { key: true } : {}),
                // (an item the reader marked as a supply: the one kind the Edit can put it back to)
                ...(def.kind === 'supply' && def.wasKind ? { wasKind: def.wasKind } : {}),
                ...(stack.story === true ? { story: true } : {}),
                // (a piece the reader made by hand is marked, so a saved character keeps it as it was)
                ...(handDef(inventory, def) ? { hand: true } : {}),
                // (a cast member's signature piece: whose it is, for the screens' chip)
                ...(typeof stack.bound === 'string' && stack.bound ? { bound: { who: nameOf?.(stack.bound) ?? stack.bound } } : {}),
                // (the capacity a pack's item carries as a bag)
                ...(packCarry(def.id, def.carry) ? { carry: packCarry(def.id, def.carry) } : {}),
            };
        })
        .sort((a, b) => ownerRank(a.owner) - ownerRank(b.owner) || (a.owner < b.owner ? -1 : a.owner > b.owner ? 1 : 0)
            || kindRank(a.kind) - kindRank(b.kind) || byName.compare(a.name, b.name)
            || (a.stack < b.stack ? -1 : a.stack > b.stack ? 1 : 0));
}

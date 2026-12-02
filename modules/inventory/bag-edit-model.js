// The Bag Edit window's model (H10; H22 Bag v4): every item you hold (carried, worn or left at a place), and each travelling companion's
// carriers with what is in or on them, with the container and place each is in, whether it is a carrier (its kind and number), what one
// weighs, and where it may go. Pure over the inventory and the people passed in.

import { holderOf, contentsOf } from './container-holder.js';
import { nestCheck } from './container-nest.js';
import { BAG_PLACE } from './state.js';
import { carrierOf, holdersOf } from './carrier-of.js';
import { weightFor } from './gear/stats-parts/weight.js';

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.stack < b.stack ? -1 : a.stack > b.stack ? 1 : 0);

/**
 * `{ items, containers, places, people }`. An item: `{ stack, def, name, qty, kind, owner, inside, worn, place, slot, holds, boxes, carrier,
 * weight }` (`inside`: the container's stack ID or null; `boxes`: the carried stacks it may go inside, `[{ stack, name }]`; `carrier`:
 * `{ kind, carry }` or null). Your stacks are all there; a companion's (one of `people`, `[{ id, name }]`, those travelling with you) only
 * while they have them, not left at a place. `containers`: your carriers that are not left at a place.
 */
export function bagEditModel(inv, { people = [] } = {}) {
    const ids = new Set(people.map(person => String(person.id)));
    const owned = Object.values(inv?.stacks ?? {}).filter(stack => inv.defs?.[stack.def]);
    const mine = owned.filter(stack => (stack.owner ?? 'party') === 'party' || (ids.has(stack.owner) && stack.place === undefined));
    // (what an item may go inside is the item sheet's rule: any carried item, a worn bag included, that the nesting check allows)
    const loose = stack => stack.place === undefined && (stack.equipped === null || stack.equipped === BAG_PLACE);
    const carried = mine.filter(stack => loose(stack) && (stack.owner ?? 'party') === 'party');
    const holders = holdersOf(inv);
    const items = mine.map(stack => {
        const def = inv.defs[stack.def];
        const boxes = loose(stack) && (stack.owner ?? 'party') === 'party'
            ? carried.filter(box => box.id !== stack.id && nestCheck(inv, stack.id, box.id).ok).map(box => ({ stack: box.id, name: inv.defs[box.def].name }))
            : [];
        return {
            stack: stack.id, def: def.id, name: def.name, qty: stack.qty, kind: def.kind, owner: stack.owner ?? 'party',
            inside: holderOf(inv, stack), worn: stack.equipped ?? null, place: stack.place ?? null, slot: def.slot ?? null,
            holds: contentsOf(inv, stack.id).length, boxes, carrier: carrierOf(inv, stack, holders), weight: weightFor(def),
        };
    }).sort(byName);
    const containers = items.filter(item => item.owner === 'party' && item.place === null && item.carrier).map(item => ({ stack: item.stack, name: item.name, holds: item.holds }));
    const places = [...new Set(items.map(item => item.place).filter(place => typeof place === 'string' && place))].sort();
    return {
        items, containers,
        places, people: people.map(person => ({ id: String(person.id), name: String(person.name) })),
    };
}

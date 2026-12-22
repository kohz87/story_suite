// The Bag Edit window's model (H10; H22 Bag v4): every item you hold (carried, worn or left at a place), and each travelling companion's
// carriers with what is in or on them, with the container and place each is in, whether it is a carrier (its kind and number), what one
// weighs, and where it may go. Pure over the inventory and the people passed in.

import { holderOf, contentsOf } from './container-holder.js';
import { nestCheck } from './container-nest.js';
import { BAG_PLACE } from './state.js';
import { carrierOf, holdersOf } from './carrier-of.js';
import { withRoom } from './skill-room.js';
import { ownWeightOf, weightFor } from './gear/stats-parts/weight.js';
import { defCarry } from './queries-parts/carry.js';
import { bagLike } from './gear/carry-parts/bag-like.js';

// A carried item that is a container before it holds anything: made as one, or a single item the game's own "is a bag" rule calls a bag (a carrying item, or a bag noun in its name).
// (a stack above one is goods, "Bag of flour x3"; a lone one that stories grant, even of a stacking def, is a bag). A place to put things, not
// a carrier: only a carrier (carrier-of.js) adds to a limit.
const isBox = (def, qty) => def.box === true || (qty === 1 && bagLike(def, defCarry(def) ?? 0));

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.stack < b.stack ? -1 : a.stack > b.stack ? 1 : 0);

/**
 * `{ items, containers, places, people }`. An item: `{ stack, def, name, qty, kind, owner, inside, worn, place, slot, rarity, holds, boxes,
 * carrier, weight, ownWeight?, baseWeight? }` (`ownWeight` only when its definition has a weight of its own, with what it weighs without it as `baseWeight`; `inside`: the container's stack ID or null; `boxes`: the carried stacks it may go inside, `[{ stack, name }]`; `carrier`:
 * `{ kind, carry }` or null, with `skill` when the reader's skill of its name says the number: `roomFor`, skill-room.js). Your stacks are all there; a companion's (one of `people`, `[{ id, name }]`, those travelling with you) too, at the place where they left them. `containers`: your things not left at a place that are carriers, hold something, or are a single
 * bag by the game's rule (`bagLike`).
 */
export function bagEditModel(inv, { people = [], roomFor = null } = {}) {
    const ids = new Set(people.map(person => String(person.id)));
    const owned = Object.values(inv?.stacks ?? {}).filter(stack => inv.defs?.[stack.def]);
    const mine = owned.filter(stack => (stack.owner ?? 'party') === 'party' || ids.has(stack.owner));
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
            inside: holderOf(inv, stack), worn: stack.equipped ?? null, place: stack.place ?? null, slot: def.slot ?? null, rarity: def.rarity ?? 'common',
            holds: contentsOf(inv, stack.id).length, boxes, carrier: withRoom(carrierOf(inv, stack, holders), stack, def.name, roomFor), weight: weightFor(def), ...ownWeightOf(def),
        };
    }).sort(byName);
    const containers = items.filter(item => item.owner === 'party' && item.place === null && (item.carrier || item.holds > 0 || isBox(inv.defs[item.def], item.qty))).map(item => ({ stack: item.stack, name: item.name, holds: item.holds }));
    const places = [...new Set(items.map(item => item.place).filter(place => typeof place === 'string' && place))].sort();
    return {
        items, containers,
        places, people: people.map(person => ({ id: String(person.id), name: String(person.name) })),
    };
}

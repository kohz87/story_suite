// The Bag Edit window's model (H10): every item you hold (carried, worn or left at a place) with the category, container and place it is in,
// the containers the window lists, the categories in order, and where each item may go. Pure over the inventory and the people passed in.

import { categoryList, categoryOf } from './bag-categories.js';
import { holderOf, contentsOf } from './container-holder.js';
import { nestCheck } from './container-nest.js';
import { BAG_PLACE } from './state.js';

// A carried item that is a container before it holds anything: made as one, a pack with a capacity, or named like one (Pack, Quiver, Pouch...).
const BOX_WORD = /\b(pack|backpack|quiver|pouch|bag|sack|satchel|case|chest|box)\b/i;
// (a stack above one is goods, "Bag of flour x3"; a lone one that stories grant, even of a stacking def, is a bag)
const isBox = (def, qty) => def.box === true || def.carry !== undefined || (def.kind !== 'equipment' && qty === 1 && BOX_WORD.test(def.name));

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.stack < b.stack ? -1 : a.stack > b.stack ? 1 : 0);

/**
 * `{ items, containers, categories, places, people }`. An item: `{ stack, def, name, qty, kind, group, inside, worn, place, slot, holds,
 * boxes }` (`inside`: the container's stack ID or null; `boxes`: the carried stacks it may go inside, `[{ stack, name }]`). `containers`:
 * the carried items that hold something, were made as a container, are a pack, or are named like one and are a single item (not a stack of two or more). `people`: `[{ id, name }]` as the caller gives them (those travelling with you).
 */
export function bagEditModel(inv, { people = [] } = {}) {
    const mine = Object.values(inv?.stacks ?? {}).filter(stack => (stack.owner ?? 'party') === 'party' && inv.defs?.[stack.def]);
    // (what an item may go inside is the item sheet's rule: any carried item, a worn bag included, that the nesting check allows)
    const loose = stack => stack.place === undefined && (stack.equipped === null || stack.equipped === BAG_PLACE);
    const carried = mine.filter(loose);
    const items = mine.map(stack => {
        const def = inv.defs[stack.def];
        const boxes = loose(stack)
            ? carried.filter(box => box.id !== stack.id && nestCheck(inv, stack.id, box.id).ok).map(box => ({ stack: box.id, name: inv.defs[box.def].name }))
            : [];
        return {
            stack: stack.id, def: def.id, name: def.name, qty: stack.qty, kind: def.kind, group: categoryOf(inv, def),
            inside: holderOf(inv, stack), worn: stack.equipped ?? null, place: stack.place ?? null, slot: def.slot ?? null,
            holds: contentsOf(inv, stack.id).length, boxes,
        };
    }).sort(byName);
    const containers = items.filter(item => item.place === null && (item.holds > 0 || isBox(inv.defs[item.def], item.qty))).map(item => ({ stack: item.stack, name: item.name, holds: item.holds }));
    const places = [...new Set(items.map(item => item.place).filter(place => typeof place === 'string' && place))].sort();
    return {
        items, containers, categories: categoryList(inv),
        places, people: people.map(person => ({ id: String(person.id), name: String(person.name) })),
    };
}

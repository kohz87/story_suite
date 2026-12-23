// Gifts to a companion NPC State holds (static rule mark `cartLoad`, owner 6 Dec). `+ item X | to: Sai` and `- item X | to: Sai` put X
//   - when X is a carrier (a bag, pack, satchel, quiver: carrier-of.js, carrier-names.js, or a kind: bag line): in the inventory, owned by Sai, with its
//     carry: Sai's bag, no keepsake;
//   - when X is a weapon or armour (gift-kind.js): as a keepsake, as before (the cap of KEEPSAKE_MAX stays);
//   - anything else, clothes included: in the first bag of Sai's with room for it (a carrier's carry less the weight of what is in it), as an ordinary
//     stack owned by Sai and `in` that bag; with no bag or no room, a loose stack owned by Sai (never a keepsake).
// A person who does not travel with you (people.travelling) gets a keepsake as before, whatever it is.
// `+ item X | from: Sai` finds X in their bag too. Pure over the inventory draft; the callers do the keepsake path.

import { knownCarrier, bagCarry } from '../carrier-names.js';
import { headNoun } from '../mount-name.js';
import { carrierOf } from '../carrier-of.js';
import { contentsOf } from '../container-holder.js';
import { weightFor } from '../gear/stats-parts/weight.js';
import { addStack, looseMatch } from '../stacks-parts/granting.js';
import { take } from '../stacks-parts/taking.js';
import { condOf, condWrite, COND_MAX } from '../state.js';
import { withYou, isGear } from './gift-kind.js';

const BAG_DEFAULT = 5;
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// What a gifted carrier adds to its owner's limit: its own number, else its name's (a known bag, pack, satchel or mount), else 5 for a bag or a quiver.
function carryOfGift(inv, stack) {
    const def = inv.defs[stack.def];
    const own = carrierOf(inv, stack);
    if (own) return own.carry || (knownCarrier(def.name)?.carry ?? BAG_DEFAULT);
    const known = knownCarrier(def.name);
    if (known) return known.carry;
    return ['bag', 'quiver'].includes(headNoun(def.name)) || bagCarry(def.name) !== null ? BAG_DEFAULT : null;
}

/** What of `stack` goes to `owner` as `n` units: the whole stack (what is in it with it), or `n` of it as a stack of its own, in `holder` (null: loose); the ID that holds it. `join` false: the part stays apart from one like it there. */
export function handOver(ctx, inv, stack, n, owner, holder, join = true) {
    const cond = condOf(stack, inv);
    const def = inv.defs[stack.def];
    if (n < stack.qty) {
        const found = join && def.stack !== false && stack.key !== true ? looseMatch(inv, stack.def, owner, stack.note, null, cond, holder) : null;
        take(inv, stack, n);
        if (found) { found.qty += n; return found.id; }
        const id = addStack(ctx, inv, stack.def, n, owner, stack.note, stack.key === true, stack.story === true);
        if (holder !== null) inv.stacks[id].in = holder;
        if (cond < COND_MAX) condWrite(ctx, inv, inv.stacks[id], cond - COND_MAX);
        return id;
    }
    for (const held of [stack, ...contentsOf(inv, stack.id)]) held.owner = owner;
    stack.equipped = null;
    delete stack.on;
    if (holder === null) delete stack.in;
    else stack.in = holder;
    return stack.id;
}

// The bags `person` has (their carrier stacks in the Bag's order: by name, then ID) with what each has room for.
function bagsOf(inv, person) {
    return Object.values(inv.stacks).filter(stack => stack.owner === person.id && stack.place === undefined && carrierOf(inv, stack))
        .sort((a, b) => (inv.defs[a.def].name < inv.defs[b.def].name ? -1 : inv.defs[a.def].name > inv.defs[b.def].name ? 1 : byId(a, b)))
        .map(stack => ({ stack, room: carrierOf(inv, stack).carry - contentsOf(inv, stack.id).reduce((sum, held) => sum + weightFor(inv.defs[held.def]) * held.qty, 0) }));
}

/**
 * Where a gift of `qty` of the stacks `ids` (yours, one def; all of them when `qty` is null) to `person` goes, when it is not a keepsake: `{ said }` after
 * it is done (the pieces are theirs: a bag, in a bag of theirs, or a loose stack of theirs), or null (weapons and armour, or a person not travelling
 * with you): the caller makes a keepsake.
 * `person`: `{ id, name }`.
 */
export function giftTo(ctx, inv, ids, person, qty = null) {
    // (a person who does not travel with you has no bag you can fill: a keepsake, as before)
    if (!withYou(ctx, person)) return null;
    const stacks = ids.map(id => inv.stacks[id]).filter(stack => stack && stack.owner === 'party' && stack.qty > 0).sort(byId);
    if (!stacks.length) return null;
    const total = qty ?? stacks.reduce((sum, stack) => sum + stack.qty, 0);
    if (total > stacks.reduce((sum, stack) => sum + stack.qty, 0)) return null;
    const def = inv.defs[stacks[0].def];
    const carry = carryOfGift(inv, stacks[0]);
    let left = total;
    const give = holder => {
        for (const stack of stacks) {
            if (!left) break;
            const n = Math.min(left, stack.qty);
            const id = handOver(ctx, inv, stack, n, person.id, holder);
            if (holder === null && carry !== null) inv.stacks[id].carry ??= carry;
            left -= n;
        }
    };
    if (carry !== null) {
        give(null);
        return { said: `${person.name} carries the ${def.name} as their bag.` };
    }
    if (isGear(def)) return null;
    const box = bagsOf(inv, person).find(row => row.room >= weightFor(def) * total);
    if (!box) {
        give(null);
        return { said: `${person.name} carries the ${def.name}.` };
    }
    give(box.stack.id);
    return { said: `${person.name} puts the ${def.name} in the ${inv.defs[box.stack.def].name}.` };
}

/** Whether giftTo would give `def` to `person` whole, as theirs: they travel with you and it is a carrier or no weapon or armour (a new lot's carrier as carryOfGift reads it). */
export function giftWhole(ctx, inv, def, person) {
    return withYou(ctx, person) && (carryOfGift(inv, { id: '', def: def.id }) !== null || !isGear(def));
}

/** `+ item X | from: Sai`: takes `qty` of X back from Sai (their things of that def, their bag itself too) → `{ ids }` the stacks now yours, or null when they have fewer. */
export function takeFromBag(ctx, inv, person, defId, qty) {
    const theirs = Object.values(inv.stacks).filter(stack => stack.def === defId && stack.owner === person.id && stack.place === undefined).sort(byId);
    if (theirs.reduce((sum, stack) => sum + stack.qty, 0) < qty) return null;
    const ids = [];
    let left = qty;
    for (const stack of theirs) {
        if (!left) break;
        const n = Math.min(left, stack.qty);
        ids.push(handOver(ctx, inv, stack, n, 'party', null));
        left -= n;
    }
    return { ids };
}

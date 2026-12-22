// What a Bag Edit reads and changes, as the replay guard witnesses it (H10): the items it names with the items around them (the containers
// they sit in or hold, which decide the nesting rule), their definitions, the category groups, and the people it may give to. Taken from the
// state before the Save runs; a Re-read that changes any of it leaves the whole Save off. Pure.

import { tableNamed, tableDefWitness, renameTargets } from './bag-table-witness.js';
import { holderOf, contentsOf } from './container-holder.js';

// The IDs a payload names as they are stored (a `new:` reference is made by the Save itself and is not in the state yet).
function namedIn(payload) {
    const ids = new Set();
    const take = value => { if (typeof value === 'string' && value && !value.startsWith('new:')) ids.add(value); };
    for (const row of payload?.containers?.rename ?? []) take(row?.stack);
    for (const id of payload?.containers?.remove ?? []) take(id);
    for (const row of payload?.categories?.set ?? []) take(row?.stack);
    for (const id of tableNamed(payload?.table)) take(id);
    for (const row of payload?.moves ?? []) { take(row?.stack); take(row?.container); }
    for (const row of payload?.carriers?.set ?? []) take(row?.stack);
    return ids;
}

// Every stack named, the stacks inside each of them, and the containers each is inside (the chain up to the carried item).
function closureOf(inv, ids) {
    const out = new Set(ids);
    for (const id of ids) {
        for (const held of contentsOf(inv, id)) out.add(held.id);
        const seen = new Set([id]);
        for (let at = holderOf(inv, inv.stacks[id]); at && !seen.has(at); at = holderOf(inv, inv.stacks[at])) {
            out.add(at);
            seen.add(at);
        }
    }
    return [...out].filter(id => inv.stacks?.[id]).sort();
}

/**
 * `{ stacks, defs, groups, targets?, people }`: the stacks in the closure of what `payload` names (as stored), their definitions, the category groups as
 * they are, the items the table's renames name (renameTargets, only when there are any), and `people` (`[{ id, keepsakes }]`, the people the Save may give to or take back from, with the keepsakes they hold).
 */
export function bagEditWitness(inv, payload, people = []) {
    const stackIds = closureOf(inv, namedIn(payload));
    const stacks = stackIds.map(id => {
        const stack = inv.stacks[id];
        return [id, { def: stack.def, owner: stack.owner, qty: stack.qty, in: stack.in ?? null, equipped: stack.equipped, place: stack.place ?? null, ...(stack.carry !== undefined ? { carry: stack.carry } : {}), ...(stack.mount === true ? { mount: true } : {}) }];
    });
    const defIds = [...new Set(stackIds.map(id => inv.stacks[id].def))].sort();
    // (H26: a Save that sets a rarity reads it too; a Save without one keeps the witness it always had)
    const rarity = (payload?.table?.edit ?? []).some(row => row?.rarity !== undefined);
    // (and one that sets a weight, or puts it back to the default, reads the weight)
    const weight = (payload?.table?.edit ?? []).some(row => row?.weight !== undefined);
    const defs = defIds.filter(id => inv.defs?.[id]).map(id => {
        const def = inv.defs[id];
        return [id, { ...tableDefWitness(def), kind: def.kind, group: def.group ?? null, stack: def.stack, slot: def.slot ?? null, ...(rarity ? { rarity: def.rarity ?? 'common' } : {}), ...(weight ? { weight: def.weight ?? null } : {}) }];
    });
    const given = (payload?.moves ?? []).filter(move => move?.to === 'give').map(move => String(move.person));
    // (H22: a carrier handed to a companion, and the limits and caps a Save writes, are read by the Save too)
    const owners = [...(payload?.moves ?? []).filter(move => typeof move?.owner === 'string').map(move => move.owner), ...(Array.isArray(payload?.limits) ? payload.limits : []).map(row => String(row?.owner))].filter(id => id !== 'party');
    const limits = Array.isArray(payload?.limits) && payload.limits.length ? { limits: inv.limits ?? null } : {};
    const caps = Array.isArray(payload?.caps) && payload.caps.length ? { caps: inv.caps ?? null } : {};
    // ("My base": a Save that marks places reads the marks as they are; any other Save keeps the witness it always had)
    const bases = Array.isArray(payload?.bases) && payload.bases.length ? { bases: inv.bases ?? null } : {};
    // (H20: the people a keepsake is taken back from, and the items a rename lands on, are read by the Save too)
    const backFrom = (Array.isArray(payload?.takeBack) ? payload.takeBack : []).map(row => String(row?.person));
    const givenTo = [...new Set([...given, ...backFrom, ...owners])].sort();
    const targets = renameTargets(inv, payload?.table);
    return {
        stacks, defs, groups: inv.groups ?? null, ...(targets.length ? { targets } : {}), ...limits, ...caps, ...bases,
        people: givenTo.map(id => {
            const person = people.find(row => row.id === id);
            return [id, person ? [...person.keepsakes].sort() : null];
        }),
    };
}

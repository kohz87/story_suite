// Which container a stack is really in (B2, bag-engine item 1). A stack's `in` can outlive its container (the reply that made it was deleted, it
// was given away or left somewhere), so readers ask here: such a stack is carried loose. Pure.

// The stack `at` names, when it is there and in the same place (both carried, or both left at one place).
const besides = (inv, stack, at) => {
    const holder = typeof at === 'string' ? inv?.stacks?.[at] : null;
    return holder && holder.place === stack.place ? holder : null;
};

/** The ID of the container `stack` is in, or null: none named, gone, somewhere else, or an `in` chain that comes back round. */
export function holderOf(inv, stack) {
    const direct = besides(inv, stack, stack?.in);
    const seen = new Set([stack?.id]);
    for (let at = direct; at; at = besides(inv, at, at.in)) {
        if (seen.has(at.id)) return null;
        seen.add(at.id);
    }
    return direct?.id ?? null;
}

/** Every stack inside a container, at any depth. */
export function contentsOf(inv, containerId) {
    const out = [];
    for (const stack of Object.values(inv?.stacks ?? {})) {
        for (let at = holderOf(inv, stack); at; at = holderOf(inv, inv.stacks[at])) {
            if (at !== containerId) continue;
            out.push(stack);
            break;
        }
    }
    return out;
}

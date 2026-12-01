// Where a stack sits inside containers (B2, bag-engine item 1). A stack's `in` names the stack it sits inside (null or absent when it is
// carried loose). Up to MAX_NEST containers deep: a Quiver in a Pack is one level, arrows in that Quiver two; a third is refused. Pure.

export const MAX_NEST = 2;

const refuse = reason => ({ ok: false, reason });

/** The stacks held directly inside a container, by stack ID (sorted). */
export function containedIn(inv, containerId) {
    return Object.values(inv?.stacks ?? {}).filter(stack => stack.in === containerId).map(stack => stack.id).sort();
}

/** How many containers a stack sits inside (0 when carried loose). A broken or looping `in` chain counts only up to where it stops. */
export function depthOf(inv, stackId) {
    const seen = new Set([stackId]);
    let depth = 0;
    let at = inv?.stacks?.[stackId]?.in ?? null;
    while (typeof at === 'string' && inv.stacks[at] && !seen.has(at)) {
        seen.add(at);
        depth += 1;
        at = inv.stacks[at].in ?? null;
    }
    return depth;
}

// Whether `target` is `from` itself or one of the containers `from` sits inside (a loop if a container would go inside what it holds).
function insideOf(inv, from, target) {
    const seen = new Set();
    let at = from;
    while (typeof at === 'string' && inv.stacks[at] && !seen.has(at)) {
        if (at === target) return true;
        seen.add(at);
        at = inv.stacks[at].in ?? null;
    }
    return false;
}

// How many levels of stacks a stack holds below itself (0 for a plain stack).
function heightOf(inv, stackId, path = new Set([stackId])) {
    let height = 0;
    for (const child of containedIn(inv, stackId)) {
        if (path.has(child)) continue;
        path.add(child);
        height = Math.max(height, 1 + heightOf(inv, child, path));
        path.delete(child);
    }
    return height;
}

/**
 * Whether a carried stack may go inside a carried container: `{ ok: true }`, or `{ ok: false, reason }` for a stack or container not
 * carried, a container put inside what it holds, or a stack (with what it holds) that would sit deeper than MAX_NEST.
 */
export function nestCheck(inv, stackId, containerId) {
    if (!inv?.stacks?.[stackId]) return refuse('That item is not carried.');
    if (!inv.stacks[containerId]) return refuse('That container is not carried.');
    if (insideOf(inv, containerId, stackId)) return refuse('A container cannot go inside what it holds.');
    if (depthOf(inv, containerId) + 1 + heightOf(inv, stackId) > MAX_NEST) {
        return refuse(`Items can sit at most ${MAX_NEST} containers deep.`);
    }
    return { ok: true };
}

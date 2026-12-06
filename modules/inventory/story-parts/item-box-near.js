// A container's or carrier's near name (static rule mark `cartLoad`, owner 6 Dec): `in: Quiver` and `on: Mule` find the one reachable container or carrier
// whose name is near (near-names.js: "Quiver" for "Patched leather quiver") when none has the name as written; several near ones are named in the
// line's reason. Pure over the stacks the caller says may take the item.

import { resolveDef } from '../../scene/names.js';
import { nearNames } from './near-names.js';

/**
 * `{ box }` the stack that takes the item, `{ many: [names] }` when several near containers could, or null (the name is some item's, or none is near).
 * `stacksOf(defId)` gives the stacks of a def that may take it, `hold(stack)` whether one holds something already (that one is preferred), `notDef`
 * the def being put away (never its own container).
 */
export function nearBox(inv, written, notDef, stacksOf, hold) {
    if (resolveDef(inv, written).status !== 'none') return null;
    const labels = id => [inv.defs[id]?.name, ...Object.entries(inv.aliases ?? {}).filter(([, to]) => to === id).map(([alias]) => alias)].filter(Boolean);
    const groups = Object.keys(inv.defs ?? {}).sort().filter(id => id !== notDef && labels(id).some(label => nearNames(written, label)))
        .map(id => ({ name: inv.defs[id].name, stacks: stacksOf(id) })).filter(group => group.stacks.length > 0);
    if (groups.length > 1) return { many: groups.map(group => group.name).slice(0, 4) };
    if (!groups.length) return null;
    const { stacks } = groups[0];
    return { box: stacks.find(hold) ?? stacks[0] };
}

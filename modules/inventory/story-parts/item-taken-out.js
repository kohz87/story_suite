// "| in: none" on an item line (static rule mark `inNone`; owner, 29 Dec: "~ item Leather saddlebags | in: none | on: Asta" was refused, "You carry no none to
// put it in", and the bags stayed in Void): the item is in nothing any more. An `on:` that says none is read the same way.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { marked } from './shared-marked.js';

const NOTHING = /^(?:none|nothing|no|n\/a|-+|–|—|loose|hands?|in hand)$/i;

/** The line without an `in:` or `on:` that names nothing (and `takenOut` set), or the line itself. An item of that very name is that item. */
export function lessNone(ctx, inv, line) {
    if (!marked(ctx, 'inNone')) return line;
    const empty = ['in', 'on'].filter(name => {
        const said = cleanName(labelOf(line, name) ?? '');
        return NOTHING.test(said || (labelOf(line, name) ?? '')) && resolveDef(inv, said).status === 'none';
    });
    if (!empty.length) return line;
    const labels = Object.fromEntries(Object.entries(line.labels).filter(([key]) => !empty.includes(key.trim().toLowerCase())));
    return { ...line, labels, takenOut: true };
}

/** Takes the `lots` of `def` that are not worn out of their bag or off their mount; returns the change in words ('' for no lots). */
export function takeOut(inv, def, lots) {
    if (!lots.length) return '';
    const from = new Set();
    for (const stack of lots) {
        if (stack.equipped !== null || (stack.in === undefined && stack.on === undefined)) continue;
        const box = inv.stacks[stack.in];
        if (box) from.add(inv.defs[box.def].name);
        delete stack.in;
        delete stack.on;
    }
    return from.size ? `${def.name} is out of ${[...from].join(' and ')}` : `${def.name} is carried loose`;
}

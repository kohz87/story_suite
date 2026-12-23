// Whether an item line's `from:`, `in:` or `on:` names where a stack lies: the person who has it, the bag it is in or the mount it is on.

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName } from '../../scene/names.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf } from '../container-holder.js';
import { standFinder } from '../mount-away.js';
import { nearNames } from './near-names.js';

const said = (line, label) => cleanName(labelOf(line, label) ?? '');

/** `stack => 0 | 1 | 2`: the line names where the stack lies by its exact name, by a near one, or not at all. */
export function lotNaming(ctx, inv, line, labels = ['from', 'in', 'on']) {
    const names = labels.map(label => said(line, label)).filter(Boolean);
    if (!names.length) return () => 2;
    // (`on: Wren` is who it was used on, not whose it is)
    const person = labels.includes('from') && said(line, 'from') ? personNamed(ctx, said(line, 'from'))?.id ?? null : null;
    const stand = standFinder(ctx, inv);
    return stack => {
        if (person !== null && stack.owner === person) return 0;
        const holder = holderOf(inv, stack);
        const boxes = [holder === null ? null : inv.defs[inv.stacks[holder].def]?.name, stand(stack)?.name].filter(Boolean);
        if (names.some(name => boxes.some(box => foldKey(box) === foldKey(name)))) return 0;
        // ("Brock's mule" is not your "Mule")
        const whose = text => /['’]s(?![\p{L}])/u.test(text);
        return names.some(name => boxes.some(box => nearNames(name, box) && (!whose(name) || whose(box)))) ? 1 : 2;
    };
}

// A bag line makes a bag (static rule mark `cartLoad`, owner 6 Dec): `+ item Canvas shoulder-satchel | kind: bag` makes the new stacks carriers, adding
// the number the name's noun gives (carrier-names.js, a hyphenated last word by its last part: satchel 5), else 5, to their owner's limit.

import { labelOf } from '../../scene/domains/common.js';
import { bagCarry } from '../carrier-names.js';
import { marked } from './shared-marked.js';

const BAG_DEFAULT = 5;

/** Whether the line's `kind:` word says bag, for a reply made with the rule. */
export const saysBag = (ctx, line) => marked(ctx, 'cartLoad') && /(?:^|[^a-z])bags?(?:[^a-z]|$)/i.test(String(labelOf(line, 'kind') ?? ''));

/** Makes the new stacks `ids` carriers with their name's number (`name` the item's). */
export function makeBags(inv, ids, name) {
    for (const id of ids) if (inv.stacks[id]) inv.stacks[id].carry ??= bagCarry(name) ?? BAG_DEFAULT;
}

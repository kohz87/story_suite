// Taking a worn thing off and putting a held one on from a `~ item` line (rule mark `wornLine`): "~ item Frieze cloak | equipped: none" takes it
// off, "| equipped: cloak" (a word for where, or a bare "| equipped") puts it on. Yours before a companion's, one piece a line; bound gear is
// refused as elsewhere. Either way it is no longer in a bag or on a cart (`in`, `on`), so a later "take off" never sends it back there.

import { labelOf } from '../../scene/domains/common.js';
import { stackNamedWorn } from './item-worn-pick.js';
import { wearPlace, WORN_PLACE } from '../wear-parts/put-on.js';
import { refuseBound } from '../stacks.js';

const OFF = /^(?:none|off|no|nothing|false)$/iu;
const BARE = /^(?:equipped|equip)$/iu;

/** The `| equipped` word a `~ item` line carries: `null` (none), `''` (a bare "| equipped"), or the word ("none" included). */
export function wornWord(line) {
    const word = labelOf(line, 'equipped', 'equip');
    if (word !== null) return word.trim();
    return BARE.test(String(line?.text ?? '').trim()) ? '' : null;
}

/** Applies the line's `| equipped` word to a piece of `def`: the change told ("Frieze cloak is taken off"), or `null` when the line has none. */
export function wornChange(ctx, inv, def, line) {
    const word = wornWord(line);
    if (word === null) return null;
    const off = OFF.test(word);
    const stack = stackNamedWorn(ctx, inv, def, off);
    refuseBound(ctx, inv, stack);
    delete stack.on;
    if (off) {
        stack.equipped = null;
        return `${def.name} is taken off`;
    }
    delete stack.in;
    const where = wearPlace(inv, stack, def, word || null);
    stack.equipped = where;
    return `${def.name} is equipped${where === WORN_PLACE ? '' : ` (${where})`}`;
}

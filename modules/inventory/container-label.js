// The `in:` label of a story item line (B2, bag-engine item 1): the container a stack goes inside, as the line names it
// (`+ item Arrows x12 | in: Quiver`). Pure.

import { labelOf } from '../scene/domains/common.js';
import { cleanName } from '../scene/names.js';

/** The container a `+ item` or `~ item` line puts its item in, cleaned; null when the line names none (or names it blank). */
export function containerNameOf(line) {
    const written = labelOf(line, 'in');
    if (written === null) return null;
    return cleanName(written) || null;
}

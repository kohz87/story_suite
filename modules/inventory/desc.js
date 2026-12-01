// An item's short description (B1, bag-engine item 3): at most 120 characters, from a pack's item definition when it gives one, else
// the story's `| desc:` label the first time the story names the item, else whatever the reader wrote in the Bag's Edit. Pure.

import { labelOf } from '../scene/domains/common.js';
import { cutAt } from '../../core/text.js';

const DESC_MAX = 120;

/** The description as stored: whitespace collapsed, at most 120 characters; null when there is none. */
export function cleanDesc(value) {
    if (typeof value !== 'string') return null;
    const text = value.replace(/\s+/g, ' ').trim();
    if (!text) return null;
    return cutAt(text, DESC_MAX).trim() || null;
}

/** The `| desc:` label of a story item line (`description:` is read too), cleaned; null when the line gives none. */
export function lineDesc(line) {
    return cleanDesc(labelOf(line, 'desc', 'description'));
}

/**
 * The description a def keeps: the pack's (`pack`, always wins when it gives one), else the def's own (an earlier mention or the reader's
 * Edit: the first one stands), else the line's (`line`). null when none of them has one.
 */
export function descFor(def, { pack = null, line = null } = {}) {
    return cleanDesc(pack) ?? cleanDesc(def?.desc) ?? (line ? lineDesc(line) : null);
}

/** The description a Bag row shows (the Item | Qty | Description table): the def's own, or '' when it has none. */
export function rowDesc(def) {
    return cleanDesc(def?.desc) ?? '';
}

// An item's short description (B1, bag-engine item 3): at most 300 characters, from a pack's item definition when it gives one, else
// the story's `| desc:` label the first time the story names the item, else whatever the reader wrote in the Bag's Edit; a later `~ item … | desc:` writes a story item's anew (rule mark `descNew`). Pure.

import { labelOf } from '../scene/domains/common.js';
import { cutAt } from '../../core/text.js';
import { DESC_MAX } from './state-parts/limits.js';

/** The description as stored: whitespace collapsed, at most `max` characters (a reply from before the rule mark `descLong`: 120, story-parts/shared-marked.js); null when there is none. */
export function cleanDesc(value, max = DESC_MAX) {
    if (typeof value !== 'string') return null;
    const text = value.replace(/\s+/g, ' ').trim();
    if (!text) return null;
    return cutAt(text, max).trim() || null;
}

/** The `| desc:` label of a story item line (`description:` is read too), cleaned; null when the line gives none. */
export function lineDesc(line, max = DESC_MAX) {
    return cleanDesc(labelOf(line, 'desc', 'description'), max);
}

/**
 * The description a def keeps: the pack's (`pack`, always wins when it gives one), else the def's own (an earlier mention or the reader's
 * Edit: the first one stands), else the line's (`line`). null when none of them has one.
 */
export function descFor(def, { pack = null, line = null, max = DESC_MAX } = {}) {
    return cleanDesc(pack, max) ?? cleanDesc(def?.desc) ?? (line ? lineDesc(line, max) : null);
}

/** The description a Bag row shows (the Item | Qty | Description table): the def's own, or '' when it has none. */
export function rowDesc(def) {
    return cleanDesc(def?.desc) ?? '';
}

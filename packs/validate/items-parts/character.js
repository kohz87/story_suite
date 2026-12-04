// Checking the player's starting record (`content.you`).

import { YOU_FIELDS, YOU_RANK_FIELDS, YOU_RANK_LABEL_MAX } from '../../limits.js';
import { oneLine } from '../../../core/text.js';
import { isObject } from '../core.js';

// Your look (`content.you`, MODULES §F126): `{ "rank": { "label": "Guild rank" } }` makes a Rank part of {{user}}'s look in a story
// that uses this pack. The label is plain text of 1 to 30 characters that goes into the narrator's instructions, so no markup
// or macro; unknown keys are refused like any other content.
export function checkYou(value, add) {
    if (!isObject(value)) { add('BAD_CONTENT', 'content.you', 'content.you must be an object: { "rank": { "label": "Guild rank" } }.'); return null; }
    let ok = true;
    for (const key of Object.keys(value)) if (!YOU_FIELDS.includes(key)) { ok = false; add('UNKNOWN_FIELD', `content.you.${key}`, `"${key}" is not a content.you field (expected ${YOU_FIELDS.join(', ')}).`); }
    const rank = value.rank;
    if (rank === undefined) return ok ? {} : null;
    if (!isObject(rank)) { add('BAD_CONTENT', 'content.you.rank', 'content.you.rank must be an object: { "label": "Guild rank" }.'); return null; }
    for (const key of Object.keys(rank)) if (!YOU_RANK_FIELDS.includes(key)) { ok = false; add('UNKNOWN_FIELD', `content.you.rank.${key}`, `"${key}" is not a content.you.rank field (expected ${YOU_RANK_FIELDS.join(', ')}).`); }
    const label = typeof rank.label === 'string' ? oneLine(rank.label) : '';
    if (!label || label.length > YOU_RANK_LABEL_MAX || /[<>{}]/.test(label)) {
        add('BAD_CONTENT', 'content.you.rank.label', `content.you.rank.label must be plain text of 1 to ${YOU_RANK_LABEL_MAX} characters (no < > { }), such as "Guild rank".`);
        return null;
    }
    return ok ? { rank: { label } } : null;
}

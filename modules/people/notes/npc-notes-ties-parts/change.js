// The `~ tie` change: applying +tag and -tag words to a ties object without mutating it.
import { TIE_TAGS, TIES_MAX_PEOPLE, ordered } from './shared-tags.js';
import { tiesText } from './record.js';
import { keyOf, readTiesObject, sortedCopy } from './shared-object.js';

const TAG_CHANGE = new RegExp(`^([+-])(${TIE_TAGS.join('|')})$`);

/**
 * The story's `~ tie` change, applied to a ties object (or null). `change` is { self, with, tags, sameAs? } (`sameAs`: every key that means `with`, when they go
 * or went by several names: +tag adds to the first of them already stored, -tag drops from all; no stored key is ever renamed), where tags are "+ally", "-rival",
 * "+owes" (this person owes `with`), or any other of the nine TIE_TAGS. Returns { ties, changed, ignored, refused }: `ties` is a new object (the input is never mutated),
 * `ignored` lists the tag words that were not `+`/`-` plus one of TIE_TAGS, and `refused` is 'self' (tying a person to
 * themself), 'name' (a name with no key), 'people' (a new person beyond the twelve) or null.
 */
export function applyTags(ties, change) {
    const base = readTiesObject(ties);
    const selfKey = keyOf(change?.self);
    const withKey = keyOf(change?.with);
    const ignored = [];
    const refuse = (refused) => ({ ties: base, changed: false, ignored, refused });
    if (!withKey) return refuse('name');
    const same = Array.isArray(change?.sameAs) ? change.sameAs : [];
    if (selfKey === withKey || same.includes(selfKey)) return refuse('self');
    const held = [...new Set([...same, withKey])].filter(key => key in base);
    const target = held[0] ?? withKey;
    const next = { ...base };
    for (const raw of Array.isArray(change?.tags) ? change.tags : []) {
        const match = TAG_CHANGE.exec(String(raw ?? '').trim());
        if (!match) { ignored.push(String(raw ?? '')); continue; }
        const [, sign, tag] = match;
        const keys = [...new Set([...held, target])];
        if (sign === '+' && !keys.some(key => next[key]?.includes(tag))) next[target] = ordered([...(next[target] ?? []), tag]);
        else if (sign === '-') for (const key of keys) {
            const left = (next[key] ?? []).filter(item => item !== tag);
            if (left.length) next[key] = ordered(left);
            else delete next[key];
        }
    }
    if (!held.length && !(target in next)) return { ties: base, changed: false, ignored, refused: null };
    if (!(target in base) && target in next && Object.keys(base).length >= TIES_MAX_PEOPLE) return refuse('people');
    const changed = tiesText(next) !== tiesText(base);
    return { ties: sortedCopy(next), changed, ignored, refused: null };
}

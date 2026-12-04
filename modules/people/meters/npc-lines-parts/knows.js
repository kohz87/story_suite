// The `| knows: A, B, C` part of a `+ npc` stub (rule mark `stubKnows`): the trained skills a new person already has, as abilities "known when met".
// At most three, each name cut like any other ability name; a repeat and a word that says nothing ("none") name no ability.
import { BUILT_IN_LIMITS, normalizeStoryList } from '../../core/core-record-parts/built-in-fields.js';
import { unknownWord } from './facts.js';

const KNOWS_SLOT = /^knows\s*:\s*/i;
const KNOWS_MAX = 3;
const DESCRIPTION = 'known when met';
// (markdown marks go; a name with no letter, or a word that says the person has none, names no ability)
const bare = name => name.replace(/[*_`~]+/g, '').trim();
const EMPTY = /^(?:nothing|no(?:ne|thing)?|no (?:trained )?skills?)$/i;

/** `slots`: a stub line's parts after the name, the role first. → { slots (without the knows parts; a role slot they took stays, empty), knows: [{ name, description }], over: more than three were named }. */
export function takeKnows(slots) {
    const written = slots.filter(part => KNOWS_SLOT.test(part)).flatMap(part => part.replace(KNOWS_SLOT, '').split(','));
    // Entries, not texts: a text would be split at a dash into a name and a description.
    const entries = written.map(bare).filter(name => /\p{L}/u.test(name) && !EMPTY.test(name) && !unknownWord(name)).map(name => ({ name, description: DESCRIPTION }));
    const named = normalizeStoryList(entries, BUILT_IN_LIMITS.abilities);
    const rest = slots.flatMap((part, at) => (!KNOWS_SLOT.test(part) ? [part] : at === 0 ? [''] : []));
    return { slots: rest, knows: named.slice(0, KNOWS_MAX), over: named.length > KNOWS_MAX };
}

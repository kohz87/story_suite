// Rule (i), the index list a keyed holder names (`list`: the people's `order`, one key per entry): replayed writes of it are fitted to
// the entries rule (i) keeps, which the reply that stored the write may not have seen. A block that fits is replayed as stored. Pure.

import { escapeKey, valueAt } from './paths.js';
import { isPlainObject } from './json.js';

// The holder `path` (parsed: `keys`) is the list of, or the list's append: { map: the entries' pointer, at: the list's } or null.
function listOf(keys, holdersOf) {
    if (keys?.[0] !== 'domains' || keys.length < 3) return null;
    const holders = holdersOf(keys[1]);
    if (!isPlainObject(holders)) return null;
    const rest = keys.at(-1) === '-' ? keys.slice(2, -1) : keys.slice(2);
    for (const [map, spec] of Object.entries(holders)) {
        if (typeof spec?.list !== 'string' || spec.list !== rest.join('/')) continue;
        const pointer = parts => `/domains/${[keys[1], ...parts].map(escapeKey).join('/')}`;
        return { map: pointer(map.split('/')), at: pointer(rest) };
    }
    return null;
}

/**
 * The op `op` of the replayed block `ops` as the ops to apply (usually itself): an append of a key the list already holds is passed
 * over (the entry was remade before the reply that stored the whole of it), and a whole new list keeps, at its end, each entry that
 * is in `state` and that the block does not remove. `written`: the paths earlier ops of the block added or replaced.
 */
export function listFitted(state, ops, op, keys, holdersOf, written) {
    const list = op?.op === 'add' || op?.op === 'replace' ? listOf(keys, holdersOf) : null;
    if (!list) return [op];
    const now = valueAt(state, list.at);
    if (keys.at(-1) === '-') {
        const again = op.op === 'add' && Array.isArray(now) && now.includes(op.value) && !written.some(at => list.at === at || list.at.startsWith(`${at}/`));
        return again ? [] : [op];
    }
    const entries = valueAt(state, list.map);
    if (!Array.isArray(op.value) || !isPlainObject(entries)) return [op];
    const gone = key => ops.some(other => other?.op === 'remove' && other.path === `${list.map}/${escapeKey(key)}`);
    const kept = Object.keys(entries).filter(key => !op.value.includes(key) && !gone(key));
    return kept.length ? [{ ...op, value: [...op.value, ...kept] }] : [op];
}

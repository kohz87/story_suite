// Story Suite v2: one override map ({ [block id]: { text, base } }) as pure updates. Each returns a new map; nothing is stored here (store.js does that).

import { baseOf } from './base.js';

const isEntry = entry => entry !== null && typeof entry === 'object' && typeof entry.text === 'string' && entry.text.trim() !== '' && typeof entry.base === 'string';

/** The usable entries of a stored value: anything that is not an object, or an entry missing its text or base, is dropped. */
export function readOverrides(raw) {
    const out = {};
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [id, entry] of Object.entries(raw)) if (isEntry(entry)) out[id] = { text: entry.text, base: entry.base };
    return out;
}

/** `map` with `block` set to `text`, written against the block's current default. Text blank or equal to the default is no override: it is removed. */
export function setOverride(map, block, text) {
    const clean = String(text ?? '');
    if (clean.trim() === '' || clean.trim() === String(block.text).trim()) return clearOverride(map, block.id);
    return { ...map, [block.id]: { text: clean, base: baseOf(block) } };
}

/** `map` without the override of `id` (Reset to default, or Use new after a default changed). */
export function clearOverride(map, id) {
    const next = { ...map };
    delete next[id];
    return next;
}

/** `map` with the override of `block` kept (Keep mine after a default changed): its text stays, and it is written against the new default. */
export function keepMine(map, block) {
    if (!Object.hasOwn(map, block.id)) return map;
    return { ...map, [block.id]: { text: map[block.id].text, base: baseOf(block) } };
}

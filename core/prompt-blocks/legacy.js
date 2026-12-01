// Story Suite v2: adopting the people and arc prompts' old settings as overrides, once, on the first read. The old settings stay where they are.

import { baseOf } from './base.js';

/**
 * `global` (the all-chats override map) with each block that has a `legacy: { module, field }` whose old stored text is the reader's own (not blank, not
 * the default) set as an override, unless one is already stored. `legacyValues`: { [module]: that module's stored settings }. `adopted` (the flag the
 * store keeps): once true, nothing is read again. → { global, adopted: true }.
 */
export function adoptLegacy({ global = {}, legacyValues = {}, blocks = [], adopted = false } = {}) {
    if (adopted) return { global, adopted: true };
    const next = { ...global };
    for (const block of blocks) {
        if (!block.legacy || Object.hasOwn(next, block.id)) continue;
        const stored = legacyValues?.[block.legacy.module]?.[block.legacy.field];
        if (typeof stored !== 'string' || stored.trim() === '' || stored.trim() === String(block.text).trim()) continue;
        next[block.id] = { text: stored, base: baseOf(block) };
    }
    return { global: next, adopted: true };
}

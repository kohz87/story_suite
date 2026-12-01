// Story Suite v2: adopting the prompts' old settings as overrides, once per block, on the first read that knows the block. The old settings stay where they are.

import { baseOf } from './base.js';

/**
 * `global` (the all-chats override map) with each block that has a `legacy: { module, field, skip? }` whose old stored text is the reader's own (not blank,
 * not the default, and not one `skip(text, moduleValues)` calls an old default) set as an override, unless one is already stored.
 * `legacyValues`: { [module]: that module's stored settings }. `adopted`: the ids already looked at (a block that registers later is looked at then).
 * → { global, adopted: [ids] }.
 */
export function adoptOldPrompts({ global = {}, legacyValues = {}, blocks = [], adopted = [] } = {}) {
    const seen = new Set(Array.isArray(adopted) ? adopted : []);
    const next = { ...global };
    for (const block of blocks) {
        if (!block.legacy || seen.has(block.id)) continue;
        seen.add(block.id);
        if (Object.hasOwn(next, block.id)) continue;
        const values = legacyValues?.[block.legacy.module];
        const stored = values?.[block.legacy.field];
        if (typeof stored !== 'string' || stored.trim() === '' || stored.trim() === String(block.text).trim()) continue;
        if (block.legacy.skip?.(stored, values) === true) continue;
        next[block.id] = { text: stored, base: baseOf(block) };
    }
    return { global: next, adopted: [...seen] };
}

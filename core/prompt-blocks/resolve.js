// Story Suite v2: which text a prompt block sends. Order for a wording block: this chat's override, then the all-chats override, then the default.
// A format block always sends its default (the code reads its shape). An override stores the hash of the default it was written against (`base`); when
// a release changes the default, the entry is stale and the page shows both texts.

import { fillTokens } from './fill.js';
import { isStale } from './base.js';

/** The default text with its tokens filled. */
export function defaultText(block, values) {
    return fillTokens(block.text, values);
}

/** The text `block` sends given the two override maps (`chat`, `global`: { [id]: { text, base } }) and the token `values`:
 * → { id, text, source: 'chat' | 'global' | 'default', readOnly, stale }. A blank override counts as none. A chat entry `builtIn` sends the default with
 * source 'chat' and adds `pinned: true`. */
export function resolveBlock(block, { chat, global, values } = {}) {
    const fallback = defaultText(block, values);
    if (block.kind !== 'wording') return { id: block.id, text: fallback, source: 'default', readOnly: true, stale: false };
    for (const [source, map] of [['chat', chat], ['global', global]]) {
        const entry = map && Object.hasOwn(map, block.id) ? map[block.id] : undefined;
        if (source === 'chat' && entry?.builtIn === true) return { id: block.id, text: fallback, source, readOnly: false, stale: false, pinned: true };
        if (entry && typeof entry.text === 'string' && entry.text.trim() !== '') {
            return { id: block.id, text: fillTokens(entry.text, values), source, readOnly: false, stale: isStale(entry, block) };
        }
    }
    return { id: block.id, text: fallback, source: 'default', readOnly: false, stale: false };
}

/** Every registered block resolved → { [id]: resolved }. */
export function resolveAll(registry, { chat, global, values } = {}) {
    const out = {};
    for (const block of registry.list()) out[block.id] = resolveBlock(block, { chat, global, values });
    return out;
}

// Story Suite v2: the running host's prompt blocks: the registry filled from every registered module's `promptBlocks` list (and the card's own fields),
// the overrides in the host settings (all chats) and in the chat's metadata (this chat only), and the old settings adopted on the first read.
// Prompts are not replayed state: nothing here goes through the store or the command bus.

import { createBlockRegistry } from './registry.js';
import { createPromptStore } from './store.js';
import { resolveBlock } from './resolve.js';
import { adoptOldPrompts } from './legacy.js';
import { cardFieldBlocks } from './card-blocks.js';
import { CARD_KEY } from './card-fields.js';
import { readOverrides } from './overrides.js';
import { CORE_PROMPT_BLOCKS } from './core-blocks.js';

const KEY = 'promptOverrides';
const ADOPTED = 'promptsAdopted';

/**
 * `moduleDefs()`: the registered module definitions; `core()`: the host's stored settings; `writeCore(key, value)`; `moduleSettings(id)`: a module's settings;
 * `metadata()`: the open chat's metadata (or null); `saveMetadata()`. A block may have `values(moduleSettings)` → the values of its `[[name]]` tokens.
 */
export function createPromptHost({ moduleDefs = () => [], core = () => ({}), writeCore = () => {}, moduleSettings = () => ({}), metadata = () => null, saveMetadata = () => {} } = {}) {
    const blocks = createBlockRegistry();
    let cardSeen = null;
    const readGlobal = () => core()?.[KEY];
    const readChat = () => metadata()?.storySuite?.[KEY];
    const store = createPromptStore({
        registry: blocks,
        readGlobal,
        writeGlobal: map => writeCore(KEY, map),
        readChat,
        writeChat: map => {
            const meta = metadata();
            if (!meta) throw new Error('Open a chat first.');
            // (in place: save points and the sealed history keep their own parts in the same object)
            if (!meta.storySuite || typeof meta.storySuite !== 'object') meta.storySuite = {};
            meta.storySuite[KEY] = map;
            saveMetadata();
        },
    });
    const adopt = () => {
        const adopted = Array.isArray(core()?.[ADOPTED]) ? core()[ADOPTED] : [];
        const pending = blocks.list().filter(block => block.legacy && !adopted.includes(block.id));
        if (!pending.length) return;
        const legacyValues = Object.fromEntries(pending.map(block => [block.legacy.module, moduleSettings(block.legacy.module)]));
        const done = adoptOldPrompts({ global: readOverrides(readGlobal()), legacyValues, blocks: pending, adopted });
        writeCore(KEY, done.global);
        writeCore(ADOPTED, done.adopted);
    };
    /** The registry, up to date with the modules registered now and the card's own fields. */
    function registry() {
        for (const block of CORE_PROMPT_BLOCKS) {
            if (!blocks.get(block.id)) blocks.register(block);
        }
        for (const def of moduleDefs()) {
            for (const block of def?.promptBlocks ?? []) {
                if (blocks.get(block?.id)) continue;
                try { blocks.register(block); } catch (error) { console.warn('[Story Suite] a prompt block was refused', error); }
            }
        }
        const card = JSON.stringify(core()?.[CARD_KEY]?.custom ?? []);
        if (card !== cardSeen) {
            blocks.setModuleBlocks('card', cardFieldBlocks(core()?.[CARD_KEY]));
            cardSeen = card;
        }
        adopt();
        return blocks;
    }
    const valuesFor = block => { try { return block.values?.(moduleSettings) ?? {}; } catch { return {}; } };
    return {
        registry,
        store,
        valuesFor,
        overrides: scope => store.overrides(scope),
        card: () => core()?.[CARD_KEY],
        writeCard: value => writeCore(CARD_KEY, value),
        /** The text block `id` sends now (its tokens filled with `values`, else the block's own), or null for a block nobody registered. */
        text(id, values) {
            const block = registry().get(id);
            if (!block) return null;
            return resolveBlock(block, { chat: store.overrides('chat'), global: store.overrides('global'), values: values ?? valuesFor(block) }).text;
        },
    };
}

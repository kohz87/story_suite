// The Settings › Prompts and card page's view: every registered prompt block grouped by module, each with the text it sends now, and the play card's
// checklist. Pure: the page renders what this returns and asks the store to change it.
import { resolveBlock, defaultText } from '../../core/prompt-blocks/resolve.js';
import { readCardFields, CARD_KEY } from '../../core/prompt-blocks/card-fields.js';
import { readCustomFields } from '../../core/prompt-blocks/card-custom.js';
import { estimateTokens } from '../../core/prompt-parts/shared-helpers.js';

/** The reader's words for a module group; a module without one shows its id. */
export const MODULE_TITLES = Object.freeze({ 'npc-state': 'NPC State', 'story-director': 'Story Director', scene: 'Scene', card: 'The play card' });

/** One block as a row: the text it sends (`text`), the built-in one (`defaultText`), where that text comes from (`source`: 'chat' | 'global' | 'default'),
 * `stale` (written against an older default), its size in tokens, and whether it is read-only (a format line). */
export function promptRow(block, { chat, global, values } = {}) {
    const resolved = resolveBlock(block, { chat, global, values });
    return {
        id: block.id, title: block.title, kind: block.kind, readOnly: resolved.readOnly,
        text: resolved.text, defaultText: defaultText(block, values), source: resolved.source, stale: resolved.stale,
        overridden: resolved.source !== 'default', tokens: estimateTokens(resolved.text), hasGlobal: Boolean(global?.[block.id]), hasChat: Boolean(chat?.[block.id]),
    };
}

/**
 * → { groups: [{ module, title, rows }], card: { fields: [{ id, label, on }], custom: [{ id, name, keep }] } }. `registry`: the prompt-block registry; `chat`,
 * `global`: the two override maps; `values`: the token values; `cardSetting`: the stored `cardFields` setting (CARD_KEY).
 */
export function promptBlocksView({ registry, chat = {}, global = {}, values = {}, cardSetting = undefined } = {}) {
    const blocks = registry.list();
    const groups = registry.modules().map(module => ({
        module, title: MODULE_TITLES[module] ?? module,
        rows: blocks.filter(block => block.module === module).map(block => promptRow(block, { chat, global, values })),
    }));
    return { groups, card: { fields: readCardFields(cardSetting), custom: readCustomFields(cardSetting) }, cardKey: CARD_KEY };
}

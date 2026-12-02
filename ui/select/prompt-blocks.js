// The Settings › Prompts and card page's view: every registered prompt block grouped by module, each with its text (as written and as sent) and the fixed
// line under it, and the play card's field list. Pure: the page renders what this returns and asks the prompt actions to change it.
import { resolveBlock, defaultText } from '../../core/prompt-blocks/resolve.js';
import { readCardList } from '../../core/prompt-blocks/card-order.js';
import { tokenNames } from '../../core/prompt-blocks/fill.js';
import { estimateTokens } from '../../core/prompt-parts/shared-helpers.js';

/** The reader's words for a module group, in the page's order; a module without one shows its id, after these. */
export const MODULE_TITLES = Object.freeze({ core: 'Story Suite', scene: 'Scene', inventory: 'Inventory', checks: 'Checks', skills: 'Skills', 'npc-state': 'NPC State', 'story-director': 'Story Director', 'data-modules': 'Data modules', card: 'The play card' });

const rank = module => { const at = Object.keys(MODULE_TITLES).indexOf(module); return at < 0 ? Object.keys(MODULE_TITLES).length : at; };

/**
 * One block as a row: the text it sends (`text`, its values filled), the same as written (`raw`, what the box edits), the built-in one both ways
 * (`defaultText`, `defaultRaw`), where the text comes from (`source`: 'chat' | 'global' | 'default'), `stale` (written against an older default), its size
 * in tokens, `pinned` (this chat is set back to the built-in text over an all-chats one), `hasGlobal` (there is an all-chats text), whether it is read-only (a format line), the `[[name]]` values it uses and the fixed line shown under it (`format`, or null).
 */
export function promptRow(block, { chat, global, valuesFor = () => ({}), format = null } = {}) {
  const values = valuesFor(block);
  const resolved = resolveBlock(block, { chat, global, values });
  const pinned = resolved.pinned === true;
  const written = resolved.source === 'default' || pinned ? block.text : (resolved.source === 'chat' ? chat : global)[block.id].text;
  return {
    id: block.id, title: block.title, kind: block.kind, readOnly: resolved.readOnly,
    text: resolved.text, raw: written, defaultText: defaultText(block, values), defaultRaw: block.text, source: resolved.source, stale: resolved.stale,
    overridden: resolved.source !== 'default' && !pinned, pinned, hasGlobal: Boolean(global && Object.hasOwn(global, block.id)), tokens: estimateTokens(resolved.text), tokenNames: tokenNames(written), format: format ? format.text : null,
  };
}

/**
 * → { groups: [{ module, title, rows }], card: [{ id, label, on, own, keep }] }. `registry`: the prompt-block registry; `chat`, `global`: the two override
 * maps; `valuesFor(block)`: its token values; `cardSetting`: the stored `cardFields` setting. A format line a wording block names (`formatId`) is shown
 * under that block, not as a row of its own.
 */
export function promptBlocksView({ registry, chat = {}, global = {}, valuesFor, cardSetting = undefined } = {}) {
  const blocks = registry.list();
  const paired = new Set(blocks.map(block => block.formatId).filter(Boolean));
  const groups = registry.modules().sort((a, b) => rank(a) - rank(b)).map(module => ({
    module, title: MODULE_TITLES[module] ?? module,
    rows: blocks.filter(block => block.module === module && !paired.has(block.id))
      .map(block => promptRow(block, { chat, global, valuesFor, format: block.formatId ? registry.get(block.formatId) : null })),
  })).filter(group => group.rows.length);
  return { groups, card: readCardList(cardSetting) };
}

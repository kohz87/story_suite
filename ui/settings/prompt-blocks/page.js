// Settings › Prompts and card: the one section. Every module's prompt blocks, then the play card's field list. Built from ui/select/prompt-blocks.js.
import { h } from '../../kit/dom.js';
import { renderBlockRow } from './block-row.js';
import { renderCardFields } from './card-fields.js';

/**
 * Builds the section from `view` (promptBlocksView's result, or null: no section). `state`: { open (the block id being edited, or null), draft ({ id: text }),
 * scope ({ id: 'chat' | 'global' }), showing ({ id: true } for Show default), notes ({ id: the last answer }), busy, error (the card's last error), form (the
 * card's open form, or null), setOpen(id | null), type(id, text), save(id, scope), reset(id, scope), useNew(id, scope), keep(id, scope), toggleDefault(id), setScope(id, scope),
 * card: { toggle(id, on), move(id, to), openForm(field | null), closeForm(), add({ name, keep }), edit(id, { name, keep }), remove(id) } }.
 */
export function renderPromptBlocksSection(view, state) {
  if (!view) return null;
  // (an own card field's narrator line is edited under the field's Edit, in the card's list)
  const own = (view.groups ?? []).find(group => group.module === 'card');
  const groups = (view.groups ?? []).filter(group => group !== own).map(group => h('div', { class: 'pb-group', dataset: { group: group.module } },
    group.rows.map(row => renderBlockRow(row, state, group))));
  return h('section', { class: 'pb-page', dataset: { card: 'prompt-blocks' } },
    h('h3', { class: 'pb-title' }, 'Prompts and card'),
    groups,
    renderCardFields(view.card, state, own));
}

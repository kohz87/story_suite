// Settings › Prompts and card: the one section. Every prompt block grouped by module, then the play card's checklist. Built from ui/select/prompt-blocks.js.
import { h } from '../../kit/dom.js';
import { renderBlockRow } from './block-row.js';
import { renderCardFields } from './card-fields.js';

/**
 * Builds the section from `view` (promptBlocksView's result, or null: no section). `state`: { open (the block id being edited, or null), draft ({ id: text }),
 * scope ({ id: 'chat' | 'global' }), showing ({ id: true } for Show default), error (last card error), setOpen(id | null), type(id, text), save(id, scope),
 * reset(id, scope), keep(id, scope), toggleDefault(id), setScope(id, scope), card: { toggle(id, on), add({ name, keep }), remove(id) } }.
 */
export function renderPromptBlocksSection(view, state) {
  if (!view) return null;
  const groups = (view.groups ?? []).map(group => h('div', { class: 'sgrp', dataset: { group: group.module } },
    h('div', { class: 'gt' }, group.title),
    group.rows.map(row => renderBlockRow(row, state))));
  return h('div', { class: 'pb-page', dataset: { card: 'prompt-blocks' } },
    h('p', { class: 'pb-note' }, 'What the narrator is told. An edit applies from the next reply. A format line is fixed: the code reads it.'),
    groups,
    renderCardFields(view.card, state));
}

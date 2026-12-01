// One item row of the Bag table: name, quantity and description on a thin line, with Edit and Drop. Edit and Drop are the existing Bag actions:
// the caller opens the item's sheet (Edit) or sends inventory.drop (Drop). ctx = { onEdit(stack), onDrop(stack), canEdit?(stack) (false: the row has no sheet, so no Edit) }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

/** → the row for `row` (ui/select/bag-groups.js: stack, name, qty, desc). */
export function bagLine(row, ctx = {}) {
  // (a stack the head reply changed has a green edge, as the mock's new rows do)
  return h('div', { class: row.isNew ? 'bag-row bag-new' : 'bag-row', role: 'row', dataset: { stack: row.stack } },
    h('span', { class: 'bag-name', role: 'cell' }, row.name),
    h('span', { class: 'bag-qty', role: 'cell' }, String(row.qty)),
    h('span', { class: 'bag-desc', role: 'cell' }, row.desc),
    h('span', { class: 'bag-acts' },
      ctx.canEdit?.(row.stack) === false ? null : button({ label: 'Edit', className: 'bag-edit', ariaLabel: `Edit ${row.name}`, onClick: () => ctx.onEdit?.(row.stack) }),
      button({ label: 'Drop', tone: 'danger', className: 'bag-drop', ariaLabel: `Drop ${row.name}`, onClick: () => ctx.onDrop?.(row.stack) })));
}

// Draws one Settings category's page: the ‹ Settings back, the name and line, then only this category's rows in small boxes by sub-group (two columns on desktop).
import { h } from '../kit/dom.js';
import { renderGroups } from './fields.js';

/**
 * `category` = { id, name, desc } (ui/select/settings-categories.js); `rows` = the rows placed in it (ui/select/settings-by-place.js, the `row` parts);
 * `ctx` = the overlay's row context (onChange, onAction, …) plus `back()` for ‹ Settings; `extra` = nodes drawn after the line and before the boxes
 * (a category's own card, e.g. the Prompts list or the Add-ons modules). Returns one `section` node with class `setw2` (two columns on desktop).
 */
export function renderCategoryPage(category, rows, ctx = {}, extra = []) {
  const back = ctx.back
    ? h('button', { type: 'button', class: 'btn2 back', dataset: { back: 'settings' }, onClick: () => ctx.back() }, '‹ Settings')
    : null;
  const list = Array.isArray(rows) ? rows : [];
  const empty = list.length === 0 && extra.length === 0 ? h('p', { class: 'fine' }, 'Nothing to set here yet.') : null;
  return h('section', { class: 'setw2', dataset: { category: category.id } },
    back,
    h('div', h('h2', category.name), h('p', { class: 'sdesc' }, category.desc)),
    extra,
    renderGroups(list.map(item => item.row ?? item), ctx),
    empty,
  );
}

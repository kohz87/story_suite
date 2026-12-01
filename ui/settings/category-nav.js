// The Settings category list: nested under Settings in the left column on the desktop, and the phone's list under Settings.
import { h } from '../kit/dom.js';

/**
 * `categories` = settingsCategories() (ui/select/settings-nav.js); `state` = { current: id | null, onPick(id) }.
 * Returns one `nav` node with a button per category (data-category), the open one marked with aria-current; each button carries the category's line too (only the phone's list shows it).
 */
export function renderCategoryNav(categories, state = {}) {
  const buttons = (Array.isArray(categories) ? categories : []).map(category => h('button', {
    type: 'button',
    class: 'si3',
    dataset: { category: category.id },
    'aria-current': String(state.current === category.id),
    onClick: () => state.onPick?.(category.id),
  }, h('span', { class: 'sct' }, h('span', { class: 'scn' }, category.name), category.desc ? h('small', { class: 'scd' }, category.desc) : null), h('span', { class: 'go', 'aria-hidden': 'true' }, '›')));
  return h('nav', { class: 'scats', 'aria-label': 'Settings categories' }, buttons);
}

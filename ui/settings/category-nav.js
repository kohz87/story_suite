// The Settings category list: the left column on the desktop and the phone's list under Settings, each row with its name, a short line and the number of settings.
import { h } from '../kit/dom.js';

const plural = n => `${n} setting${n === 1 ? '' : 's'}`;

/**
 * `categories` = SETTINGS_CATEGORIES (ui/select/settings-categories.js); `state` = { counts: { [id]: number }, current: id | null, onPick(id), onBack?() }.
 * Returns one `nav` node: a ‹ Settings back row (when `onBack` is given), then one button per category, the open one marked with aria-current.
 */
export function renderCategoryNav(categories, state = {}) {
  const counts = state.counts ?? {};
  const back = state.onBack
    ? h('button', { type: 'button', class: 'si3 back', onClick: () => state.onBack() }, '‹ Settings')
    : null;
  const buttons = (Array.isArray(categories) ? categories : []).map(category => h('button', {
    type: 'button',
    class: 'si3',
    dataset: { category: category.id },
    'aria-current': String(state.current === category.id),
    onClick: () => state.onPick?.(category.id),
  },
  h('i', { 'aria-hidden': 'true' }, category.icon ?? '•'),
  h('span', h('b', category.name), h('small', plural(counts[category.id] ?? 0)))));
  return h('nav', { class: 'snav', 'aria-label': 'Settings categories' }, back, buttons);
}

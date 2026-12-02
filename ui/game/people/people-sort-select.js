// Builds the People page's sort choice (Last seen · Name · Closeness) as a select; onChange(key) runs with the chosen sort key.
import { h } from '../../kit/dom.js';
import { PEOPLE_SORTS } from './people-sort.js';

/** `value` = the current sort key; the select is labelled "Sort people". */
export function sortSelect({ value = 'last-seen', onChange = null } = {}) {
  const select = h('select', {
    class: 'gsort', 'aria-label': 'Sort people', dataset: { sort: 'people' },
    onChange: event => onChange?.(event.target?.value ?? value),
  }, PEOPLE_SORTS.map(([key, label]) => h('option', { value: key, selected: key === value ? true : null }, label)));
  select.value = PEOPLE_SORTS.some(([key]) => key === value) ? value : 'last-seen';
  return select;
}

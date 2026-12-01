// Sorts the settings view-model's rows into their places (ui/select/settings-places.js): each Settings category, the Story page and the Pulse and checks page.

import { placeOf } from './settings-places.js';
import { SETTINGS_CATEGORIES } from './settings-categories.js';

/**
 * `sections`: the view-model sections (`{ id, rows }`). → `{ categories: { [category id]: [{ section, row }] }, story: [{ section, row }], pulse: [...], unplaced: [{ section, row }] }`.
 * Every category id is a key (an empty list when it has no rows); `unplaced` holds rows that no place takes (the coverage test keeps it empty).
 */
export function groupRowsByPlace(sections) {
  const out = { categories: {}, story: [], pulse: [], unplaced: [] };
  for (const category of SETTINGS_CATEGORIES) out.categories[category.id] = [];
  for (const section of Array.isArray(sections) ? sections : []) {
    for (const row of Array.isArray(section?.rows) ? section.rows : []) {
      const place = placeOf(row, section.id);
      const hit = { section, row };
      if (place === 'story') out.story.push(hit);
      else if (place === 'pulse') out.pulse.push(hit);
      else if (place && Object.prototype.hasOwnProperty.call(out.categories, place)) out.categories[place].push(hit);
      else out.unplaced.push(hit);
    }
  }
  return out;
}

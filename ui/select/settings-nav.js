// The Settings categories the open view-model has: each with the view-model section that draws it, holding only the rows placed in it (settings-places.js), and what the search looks through.

import { SETTINGS_CATEGORIES } from './settings-categories.js';
import { placeOf } from './settings-places.js';

// The category a view-model section draws (the others are named after their section).
const SOURCE = { suite: 'start' };

// Other names a link may use for a category or page (the Help answers and the older page ids).
const ALIASES = { start: 'suite', director: 'cast', tools: 'diagnostics' };

/** The category or page id for a link's id. */
export const placeId = id => ALIASES[id] ?? id;

const rowsIn = (sections, place) => sections.flatMap(section => (section.rows ?? []).filter(row => placeOf(row, section.id) === place));

// A plug-in that stands in for the RPG, while the RPG's own category is not listed.
const standsIn = (page, listed) => page.section.slot === 'rpg' && !listed.some(category => category.id === 'rpg');

/**
 * `sections`: the view-model's sections. → `[{ id, name, desc, section }]` in the left column's order, plug-in pages after Add-ons (one that stands in for the RPG takes Text RPG's place). `section` is the page's own
 * section object when every row of it stays in the category, else a copy with the rows placed here.
 * A category with no section and no rows is left out.
 */
export function settingsCategories(sections) {
  const all = Array.isArray(sections) ? sections : [];
  const out = [];
  for (const category of SETTINGS_CATEGORIES) {
    const own = all.find(section => section.id === (SOURCE[category.id] ?? category.id));
    const rows = rowsIn(all, category.id);
    if (own) out.push({ ...category, section: rows.length === (own.rows ?? []).length ? own : { ...own, rows } });
    else if (rows.length) out.push({ ...category, section: { id: category.id, name: category.name, desc: category.desc, special: null, rows } });
  }
  const plugins = all.filter(section => String(section.id).startsWith('plugin-')).map(section => ({ id: section.id, name: section.name, desc: section.desc, section }));
  const at = out.findIndex(category => category.id === 'help');
  out.splice(at < 0 ? out.length : at, 0, ...plugins.filter(page => !standsIn(page, out)));
  const stand = plugins.find(page => standsIn(page, out));
  if (stand) {
    const order = SETTINGS_CATEGORIES.map(category => category.id);
    const next = out.findIndex(category => order.indexOf(category.id) > order.indexOf('rpg'));
    out.splice(next < 0 ? out.length : next, 0, stand);
  }
  return out;
}

/** The module switches and their features as rows, so one search finds every setting: `[{ id: 'suite', name, rows }]` (a row's key is the switch's own). */
export function featureSections(modules, name) {
  const set = modules?.[modules?.scope ?? 'chat'] ?? {};
  const rows = (modules?.defs ?? []).flatMap(def => (def.subs ?? []).map(sub => ({
    key: `modules.${modules.scope ?? 'chat'}.${def.id}.${sub.key}`, group: def.name, type: 'sw', label: sub.label, hint: sub.hint || null,
    value: set[def.id]?.subs?.[sub.key] ?? sub.on, default: null, options: null, unit: null, tags: [], wide: false,
  })));
  return rows.length ? [{ id: 'suite', name, rows }] : [];
}

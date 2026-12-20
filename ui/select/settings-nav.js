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

/**
 * `sections`: the view-model's sections. → `[{ id, name, desc, section }]` in the left column's order, plug-in pages after Add-ons. `section` is the page's own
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
  out.splice(at < 0 ? out.length : at, 0, ...plugins);
  return out;
}

const PAGES = Object.freeze({ story: 'Story', pulse: 'Pulse and checks' });

/** The settings that live on the story's own pages, not in a category, so one search finds them too: `[{ id, name, rows }]`. (Scene spoilers is left out: no page uses it.) */
export function storyPageSections(sections) {
  return Object.entries(PAGES).map(([id, name]) => ({ id, name, rows: rowsIn(Array.isArray(sections) ? sections : [], id).filter(row => row.key !== 'director.sceneSpoilers') })).filter(page => page.rows.length);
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

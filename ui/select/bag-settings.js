// The Settings page for the Bag: the carry limit and the encumbrance switch, read from Story Block's settings bucket and the feature list.
import { LOAD_LIMIT, loadLimitOf } from '../../modules/inventory/load-limit.js';
import { FEATURE } from '../../modules/inventory/state-parts/features.js';

/** The page's switch rows: the row key → the feature it switches. */
export const BAG_FEATURE_ROWS = Object.freeze({ 'bag.encumbered': FEATURE.encumbrance });
const ids = new Set(Object.values(BAG_FEATURE_ROWS));

const row = (key, type, label, value, def, extra = {}) => ({
  key, group: 'Bag and gear', type, label, hint: extra.hint ?? null, value, default: def, options: null, unit: null, tags: [], wide: false,
});

/** The page's rows for `values` (the 'story-block' bucket, or nothing: the defaults show) and the feature list `features` (the switch shows only when the list has it). */
export function selectBagRows(values, features) {
  const v = values && typeof values === 'object' ? values : {};
  const list = Array.isArray(features) ? features : [];
  const out = [row('bag.loadLimit', 'num', 'Carry limit', loadLimitOf(v.loadLimit), LOAD_LIMIT.default, { hint: 'The load you carry yourself, 1 to 500; mounts and carts with you add to it' })];
  for (const [key, id] of Object.entries(BAG_FEATURE_ROWS)) {
    const f = list.find(x => x && x.id === id);
    if (f) out.push(row(key, 'sw', String(f.label ?? id), f.on === true, f.default !== false, { hint: f.describe ? String(f.describe) : null }));
  }
  return out;
}

/** Takes the page's switch off the Story Block card: `parts` = { defList, set } (moduleParts). The card's count follows. */
export function withoutBagFeatures(parts) {
  const defList = parts.defList.map(d => ({ ...d, subs: d.subs.filter(s => !ids.has(s.key)) })).filter(d => d.subs.length);
  const set = { ...parts.set };
  for (const d of parts.defList) {
    const kept = defList.find(x => x.id === d.id);
    if (kept) set[d.id] = { on: kept.subs.some(x => x.on), subs: Object.fromEntries(kept.subs.map(x => [x.key, x.on])) };
    else delete set[d.id];
  }
  return { defList, set };
}

/** Whether `id` is one of the page's switches. */
export const isBagFeature = id => ids.has(id);

// Which folding section of a reply is open: Rolls, Changes or What next. The choice is kept per user (the stored map is `{ rolls, changes, next }`
// booleans); a section the map does not name keeps its default: Changes open, the others folded.

/** The folding sections in their order on a reply. */
export const FOLD_IDS = Object.freeze(['rolls', 'changes', 'next']);
const DEFAULT = Object.freeze({ rolls: false, changes: true, next: false });

// Only the known sections with a boolean are kept; anything else (a stale key, a string) is dropped.
function readMap(prefs) {
  const out = {};
  if (prefs === null || typeof prefs !== 'object' || Array.isArray(prefs)) return out;
  for (const id of FOLD_IDS) if (typeof prefs[id] === 'boolean') out[id] = prefs[id];
  return out;
}

/** Whether section `id` is open under `prefs` (the stored map, or anything else for none): its kept value, else its default. */
export function foldOpenOf(prefs, id) {
  const map = readMap(prefs);
  if (!FOLD_IDS.includes(id)) return false;
  return map[id] ?? DEFAULT[id];
}

/** The map after section `id` is set open (true) or shut (false): every other section keeps its value; the result has all three keys. */
export function foldPrefsWith(prefs, id, open) {
  const map = readMap(prefs);
  const out = Object.fromEntries(FOLD_IDS.map(key => [key, map[key] ?? DEFAULT[key]]));
  if (FOLD_IDS.includes(id)) out[id] = open === true;
  return out;
}

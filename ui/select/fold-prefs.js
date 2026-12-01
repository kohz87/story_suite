// Which folding section of a reply is open: Rolls, Changes or What next. The choice is kept per user (the stored map is `{ rolls, changes, next }`
// booleans); a section the map does not name keeps its default: What next open, so the newest reply's choices show; Rolls and Changes folded to their one line.

/** The folding sections in their order on a reply. */
export const FOLD_IDS = Object.freeze(['rolls', 'changes', 'next']);
const DEFAULT = Object.freeze({ rolls: false, changes: false, next: true });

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

// The preference each section is kept under (ui/runtime/prefs.js keeps "folded", the opposite of open; ui/port/user-folds.js keeps these keys with the user's settings).
const keyOf = id => `reply.${id}`;

/**
 * The folds of one user, kept in `prefs` (ui/runtime/prefs.js getFold / setFold; without one they last only on this page).
 * → { read() → the whole { rolls, changes, next } open map, write(map) }.
 */
export function foldStore(prefs = null) {
  let own = null;
  return {
    read: () => Object.fromEntries(FOLD_IDS.map(id => [id, prefs ? !prefs.getFold(keyOf(id), !DEFAULT[id]) : foldOpenOf(own, id)])),
    write(map) {
      const before = this.read();
      own = map;
      if (prefs) for (const id of FOLD_IDS) if (foldOpenOf(map, id) !== before[id]) prefs.setFold(keyOf(id), !foldOpenOf(map, id));
    },
  };
}

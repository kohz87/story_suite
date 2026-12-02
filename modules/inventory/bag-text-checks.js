// The checks the Bag text needs before a Save (H20) that a single line cannot show: a name, note or group belongs to the item, not to one
// line, so the lines of one item must agree; and a new line may not take the name of a line already there (one line per item). Pure.

const low = text => String(text ?? '').toLowerCase();
const PATHED = new Set(['carried', 'in', 'left']);

/** The path a line asks for: its header's levels where the root has groups; under Equipment only when it names any (else no change). */
export const wantedPath = item => (PATHED.has(item.root.kind) || item.path.length ? item.path : null);

/** `a` and `b` are the same path (null is no path). */
export const samePath = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * The errors `{ line, message }` of `pairs` (`[[start, edited]]`, start items with `ref`) and `added`: lines of one item (`defOf(stack)`) that
 * ask for different names, notes or groups, and an added line named as another line is.
 */
export function bagTextChecks(pairs, added, defOf) {
  const errors = [];
  const fail = (line, message) => errors.push({ line, message: `Line ${line}: ${message}` });
  const byDef = new Map();
  for (const [start, edited] of pairs) {
    if (!start.ref?.stack) continue;
    const def = defOf(start.ref.stack);
    if (!byDef.has(def)) byDef.set(def, []);
    byDef.get(def).push([start, edited]);
  }
  for (const lines of byDef.values()) {
    if (lines.length < 2) continue;
    const path = item => (wantedPath(item) ? JSON.stringify(wantedPath(item)) : null);
    const fields = [['name', item => item.name], ['note', item => item.note], ['group', path]];
    for (const [word, read] of fields) {
      const asked = new Set(lines.map(([, edited]) => read(edited)).filter(value => value !== null));
      if (asked.size < 2) continue;
      // (the line to fix is one that changed; the other is a line of the same item that asks for something else)
      const [start, changed] = lines.find(([was, now]) => read(now) !== null && read(now) !== read(was)) ?? lines[1];
      const other = lines.find(([, now]) => now !== changed && read(now) !== null && read(now) !== read(changed))?.[1] ?? lines[0][1];
      fail(changed.line, `${start.name} is also on line ${other.line}; one item has one ${word}, so give both lines the same ${word}.`);
      break;
    }
  }
  const named = new Map();
  for (const [, edited] of pairs) if (!named.has(low(edited.name))) named.set(low(edited.name), edited.line);
  for (const edited of added) {
    const at = named.get(low(edited.name));
    if (at !== undefined) fail(edited.line, `${edited.name} is already on line ${at}; one line per item, so change the count there.`);
    else named.set(low(edited.name), edited.line);
  }
  return errors;
}

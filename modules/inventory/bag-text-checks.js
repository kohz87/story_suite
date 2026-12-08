// The checks the Bag text needs before a Save (H20) that a single line cannot show: a name, note or group belongs to the item, not to one
// line, so the lines of one item must agree; and a renamed or new line may not take the name of another item's line (one line per item).
// Pure.

const low = text => String(text ?? '').toLowerCase();
const PATHED = new Set(['carried', 'asset']);

/** The path a line asks for: its header's levels where the root (an Inventory, or Assets) or a carrier has groups; under Equipment only when it names any (else no change). */
export const wantedPath = item => (PATHED.has(item.root.kind) || item.root.inventory || item.carrier || item.path.length ? item.path : null);

/** `a` and `b` are the same path (null is no path). */
export const samePath = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * The errors `{ line, message }` of `pairs` (`[[start, edited]]`, start items with `ref`) and `added`: lines of one item (`defOf(stack)`) that
 * ask for different names, notes, groups or rarities, a line renamed onto the name another item's line has (the Save would make it that item and
 * change that one too), and an added line named as another line is. `nameOf(stack)` is the item's own name
 * (a bag written "Leather pack (2)" is still a Leather pack).
 */
export function bagTextChecks(pairs, added, defOf, nameOf = () => null) {
  const errors = [];
  const fail = (line, message) => errors.push({ line, message: `Line ${line}: ${message}` });
  const real = (start, item) => (item.name === start.name && start.ref?.stack ? nameOf(start.ref.stack) ?? item.name : item.name);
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
    // (each field as a line asks for it, `item` being the line now or as it opened)
    const fields = [['name', (start, item) => real(start, item)], ['note', (start, item) => item.note], ['group', (start, item) => path(item)], ['rarity', (start, item) => item.rarity ?? null]];
    for (const [word, read] of fields) {
      const now = ([start, edited]) => read(start, edited);
      const asked = new Set(lines.map(now).filter(value => value !== null));
      if (asked.size < 2) continue;
      // (the line to fix is one that changed; the other is a line of the same item that asks for something else)
      const changed = lines.find(pair => now(pair) !== null && now(pair) !== read(pair[0], pair[0])) ?? lines[1];
      const other = lines.find(pair => pair !== changed && now(pair) !== null && now(pair) !== now(changed)) ?? lines[0];
      fail(changed[1].line, `${changed[0].name} is also on line ${other[1].line}; one item has one ${word}, so give both lines the same ${word}.`);
      break;
    }
  }
  // (a line whose old name is written again elsewhere is matched to that line, so only the names now written can clash)
  const owners = new Map();
  const ownerOf = start => (start.ref?.stack ? defOf(start.ref.stack) : start);
  for (const [start, edited] of pairs) {
    if (!owners.has(low(real(start, edited)))) owners.set(low(real(start, edited)), []);
    owners.get(low(real(start, edited))).push({ owner: ownerOf(start), line: edited.line });
  }
  for (const [start, edited] of pairs) {
    if (low(edited.name) === low(start.name)) continue;
    const clash = (owners.get(low(edited.name)) ?? []).find(entry => entry.owner !== ownerOf(start));
    if (clash) fail(edited.line, `${edited.name} is already on line ${clash.line}; one line per item, so change the count there.`);
  }
  // (one line per item in a group: the same name under two people, two bags or two places is two things, owner 3 Dec: a shawl for each twin)
  // (a new line may never take the name of a thing you already have; two new lines of one name are one only in the same group)
  const named = new Map();
  for (const [, edited] of pairs) if (!named.has(low(edited.name))) named.set(low(edited.name), edited.line);
  const fresh = new Map();
  const at = edited => JSON.stringify([edited.key ?? '', low(edited.name)]);
  for (const edited of added) {
    const line = named.get(low(edited.name)) ?? fresh.get(at(edited));
    if (line !== undefined) fail(edited.line, `${edited.name} is already on line ${line}; one line per item, so change the count there.`);
    else fresh.set(at(edited), edited.line);
  }
  return errors;
}

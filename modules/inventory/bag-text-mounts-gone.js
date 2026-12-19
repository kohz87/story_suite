// The story mounts the edited Bag text no longer has: which new header is a mount renamed (bag-text-plan.js asks), and which mounts were deleted with their
// header, so the Save takes them away (`mounts.remove`; owner, 14 Dec: a cart the story added could not be removed from the Bag). Pure.

import { leftIn } from './bag-text-carriers.js';

const low = text => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Whether a new header (`row` of `parsed`) can be the mount `mount` of `before` renamed: `kept(row, mount)` the lines of its own still under it, `fits(row, mount)`. */
export function sameHeader(before, parsed) {
  // (the lines written under a header, by name: a renamed header keeps most of what it held, whatever was changed in a line or moved)
  const under = (read, row) => read.groups.filter(group => group.chain.includes(row.key)).flatMap(group => group.items.map(item => low(item.name)));
  const kept = (row, mount) => { const rest = under(before, mount); return under(parsed, row).filter(name => { const at = rest.indexOf(name); if (at >= 0) rest.splice(at, 1); return at >= 0; }).length; };
  // (a header with none of its lines left still is the mount when nothing else is written under it, or the mount held nothing)
  const fits = (row, mount) => kept(row, mount) > 0 || !under(parsed, row).length || !under(before, mount).length;
  return { kept, fits };
}

/** Whether the text has a header of the old layout ([Carried], [Equipment > You], [Belongings > Ys]), which never listed the story's mounts. */
export const oldLayout = parsed => (parsed?.groups ?? []).some(({ root }) => root.legacy === true || (!root.sub && (root.kind === 'worn' || (root.kind === 'keep' && !root.inventory))));

/**
 * The story mounts whose header was deleted → `{ removes: [{ mount, remove: true }], errors: [{ line, message }] }`, read after the renames are found. A new header
 * with the same number may be the deleted one renamed, and a line still written that was under it would fall into the group above: both are
 * said, so nothing is lost by a guess. Text in the old layout, which never listed mounts, takes none away.
 */
export function mountRemoves(before, parsed, pairs) {
  if (oldLayout(parsed)) return { removes: [], errors: [] };
  const now = new Set([...parsed.carriers.values()].filter(row => row.story).map(row => row.story));
  const had = new Set([...before.carriers.values()].map(row => low(row.name)));
  const gone = [...before.carriers.values()].filter(row => row.story && !now.has(row.story));
  const { fits } = sameHeader(before, parsed);
  const errors = [];
  for (const mount of gone) {
    const maybe = [...parsed.carriers.values()].find(row => !row.story && !row.parent && !had.has(low(row.name)) && row.carry === mount.carry && fits(row, mount));
    if (maybe) errors.push({ line: maybe.line, message: `Line ${maybe.line}: is ${maybe.name} the mount ${mount.name}, renamed? Save the rename first, then the rest.` });
    else errors.push(...leftIn(before, parsed, pairs, mount));
  }
  return { removes: gone.map(row => ({ mount: row.story, remove: true })), errors };
}

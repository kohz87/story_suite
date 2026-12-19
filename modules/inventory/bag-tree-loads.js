// Each person's load as the Bag text says it (H22, Bag v4), for the preview's chips and the status line: what their lines weigh (a line of a
// thing the Bag has weighs what it does; a new line 1 a unit; a keepsake 1) and their carriers, against their base plus their carriers'
// numbers (and the scene's mounts and carts with you, each under whoever's inventory has it). What is at a place counts to nobody. Pure over parseBagText's answer and the Bag Edit model.

import { PERSON_BASE } from './load-people.js';
import { atLimit } from './gear/carry-parts/load.js';
import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { stabledAt } from './story-mounts.js';
import { oldLayout } from './bag-text-mounts-gone.js';

const low = text => String(text ?? '').toLowerCase();

// The scene's mounts and carts with the party once the text is saved, each with `owner`: whose inventory its header is under (a companion's
// adds to their limit, owner 15 Dec), by their header when it is written (a moved one by the carry rule for its new place), none when its
// header is deleted (it goes with the Save; text of the old layout deletes none, and keeps each where the Bag has it). Without `storyMounts`, the model's `mounts` (yours).
function sceneMounts(parsed, model, reader) {
  if (!model.storyMounts?.length) return (model.mounts ?? []).map(row => ({ ...row, owner: 'party' }));
  const rows = new Map([...(parsed?.carriers?.values() ?? [])].filter(row => row.story).map(row => [row.story, row]));
  const headers = new Map([...rows].map(([name, row]) => [name, row.root]));
  const crew = [reader, ...(model.people ?? []).map(person => person.name)].filter(Boolean);
  const old = oldLayout(parsed);
  return model.storyMounts.filter(mount => {
    const root = headers.get(mount.name);
    if (!root) return old && mount.place === null;
    if (root.kind !== 'asset') return true;
    return low(root.place) !== low(mount.place) && travelsWith(stabledAt(root.place), model.here ?? '', crew);
  }).map(mount => ({ ...mount, owner: rows.get(mount.name)?.root?.kind === 'asset' ? 'party' : rows.get(mount.name)?.owner ?? mount.owner ?? 'party' }));
}

/** The band a load shows in (the chips, the status line): 'over' past the limit (red), 'at' right at it (amber), else 'normal'. */
export const limitLevel = (load, limit) => (load > limit ? 'over' : load > 0 && load === limit ? 'at' : 'normal');

/** A carrier's short name for a chip: its last word ("Leather pack" → "pack", "Brown mare" → "mare"). */
export const shortName = name => low(String(name ?? '').trim().split(/\s+/).at(-1) ?? '');

/**
 * `parsed` (parseBagText's), `model` (`{ items, people, limits, loadLimit, mounts }`, `mounts` the scene's mounts and carts with you), `reader` (your name) → `[{ owner, name, load, limit, base,
 * carriers: [{ name, carry }], level: 'normal' | 'at' | 'over', over }]`: you first, then each person who has a group in the text.
 */
export function textLoads(parsed, model = {}, reader = '') {
  const weights = new Map((model.items ?? []).map(item => [low(item.name), Number.isSafeInteger(item.weight) ? item.weight : 1]));
  const weightOf = name => weights.get(low(name)) ?? 1;
  // (a keepsake is one item whatever it is called; a stack a companion owns and wears weighs what it does)
  const keepsakes = new Set((model.people ?? []).flatMap(person => (person.keepsakes ?? []).map(entry => `${person.id}\u0000${low(entry.name)}`)));
  const owners = new Map([['party', reader || 'You']]);
  for (const group of parsed?.groups ?? []) if (group.root.kind === 'keep') owners.set(group.owner, group.root.person.name);
  const mounts = sceneMounts(parsed, model, reader);
  return [...owners].map(([owner, name]) => {
    let load = 0;
    for (const item of parsed?.items ?? []) if (item.owner === owner) load += item.qty * (item.root.kind === 'keep' && !item.root.inventory && !item.carrier && (keepsakes.has(`${owner}\u0000${low(item.name)}`) || !weights.has(low(item.name))) ? 1 : weightOf(item.name));
    const carriers = [...(parsed?.carriers?.values() ?? [])].filter(row => row.owner === owner && !row.story).map(row => ({ name: row.name, carry: row.carry }));
    for (const row of carriers) load += weightOf(row.name);
    // (the scene's mounts and carts with you add to the limit of whoever's inventory has them and weigh nothing in the text: they are not lines of it)
    for (const row of mounts) if (row.owner === owner) carriers.push({ name: row.name, carry: row.carry });
    const stored = model.limits?.[owner];
    const base = parsed?.limits?.get(owner)?.value ?? stored ?? (owner === 'party' ? model.loadLimit ?? PERSON_BASE : PERSON_BASE);
    const limit = base + carriers.reduce((sum, row) => sum + row.carry, 0);
    return { owner, name, load, limit, base, carriers, level: limitLevel(load, limit), over: atLimit(load, limit) };
  });
}

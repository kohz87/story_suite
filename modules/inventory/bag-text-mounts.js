// The story's mounts and carts in the Bag's text (story-mounts.js gives them): the name each header is written with, finding a header that
// names one (that mount, never a new carrier), the lines that may not be written under one, and where a Save moves one (`mounts.edit`'s
// `where`). Its carry number is the carry limit's own: a number typed over it is ignored, and a header left out changes nothing. Pure.

import { whereWith } from '../scene/mounts-parts/ride.js';
import { ridersOf } from '../scene/mounts-parts/riders.js';
import { stabledAt } from './story-mounts.js';
import { CARRY_MAX } from './state.js';

const tidy = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const low = text => tidy(text).toLowerCase();
const levelName = name => tidy(String(name ?? '').replace(/\|/g, '/').replace(/>/g, '›'));

/**
 * `mounts` (storyMountsOf's) → each with `shown` (the name its header is written with: its own, or "Name (2)" when an item, a bag, a group or
 * another mount in the text has that name), `names` (the header names that mean it) and `carry` held to what a header can say. `taken`: the
 * names the text's items, carriers and top groups use.
 */
export function mountHeaders(mounts, taken = []) {
  const used = new Set(taken.map(low));
  const items = new Set(used);
  return (Array.isArray(mounts) ? mounts : []).map(mount => {
    const own = levelName(mount.name);
    let shown = own;
    for (let n = 2; used.has(low(shown)); n += 1) shown = `${own} (${n})`;
    used.add(low(shown));
    return { ...mount, shown, names: [...new Set([low(shown), ...(items.has(low(own)) ? [] : [low(own)])])], carry: Math.min(mount.carry, CARRY_MAX) };
  });
}

/** `mounts` (mountHeaders') → `name => mount | null`: the story mount a header level names (a shown name first). */
export function mountFinder(mounts) {
  const list = Array.isArray(mounts) ? mounts : [];
  const byName = new Map();
  for (const mount of list) byName.set(low(mount.shown), mount);
  for (const mount of list) for (const name of mount.names) if (!byName.has(name)) byName.set(name, mount);
  return name => byName.get(low(name)) ?? null;
}

/**
 * Marks the parsed carriers that are story mounts (`story`: the mount's name; its kind and number are the mount's) and refuses what may not
 * be written: a mount inside a carrier, written twice, or with an item or a bag under it. `fail(index, message)` (index from 0).
 */
export function markMounts({ carriers, groups }, find, fail) {
  const seen = new Map();
  const inside = name => `${name} is a story mount: put what it carries under the person or place it is with.`;
  for (const carrier of carriers.values()) {
    const mount = find(carrier.name);
    if (!mount) continue;
    Object.assign(carrier, { story: mount.name, kind: 'mount', carry: mount.carry });
    if (carrier.parent) fail(carrier.line - 1, `${mount.shown} is a story mount: it goes right under a person or a place.`);
    if (seen.has(mount.name)) fail(carrier.line - 1, `${mount.shown} is a story mount and is on line ${seen.get(mount.name)} already: write it once.`);
    else seen.set(mount.name, carrier.line);
  }
  const holder = keys => keys.map(key => carriers.get(key)).find(carrier => carrier?.story);
  for (const carrier of carriers.values()) {
    const above = carrier.parent ? holder([carrier.parent]) : null;
    if (above) fail(carrier.line - 1, inside(above.name));
  }
  for (const group of groups) {
    const mount = holder(group.chain);
    if (mount) for (const item of group.items) fail(item.line - 1, inside(mount.name));
  }
}

// Whose a mount's header puts it: the reader (Carried or your Equipment), a companion, or a place.
const spot = root => (root.kind === 'asset' ? `asset:${low(root.place)}` : root.kind === 'keep' ? root.person.id : 'party');

// A companion's mount: the verb it had ("ridden by", "pulled by"), else "led by" (a cart is not ridden).
const ledBy = (where, name) => (ridersOf(where).length ? whereWith(where, [name]) : `led by ${name}`);

/**
 * `before` and `parsed` (parseBagText's answers for the start and the edited text), `mounts` (mountHeaders') → `[{ mount, where }]`, the
 * `mounts.edit` payloads of the story mounts whose header moved to another person or place.
 */
export function mountMoves(before, parsed, mounts) {
  const find = new Map((mounts ?? []).map(mount => [mount.name, mount]));
  const now = new Map([...parsed.carriers.values()].filter(row => row.story).map(row => [row.story, row]));
  const out = [];
  for (const start of [...before.carriers.values()].filter(row => row.story)) {
    const edited = now.get(start.story);
    if (!edited || spot(edited.root) === spot(start.root)) continue;
    const { root } = edited;
    const where = root.kind === 'asset' ? stabledAt(root.place) : root.kind === 'keep' ? ledBy(find.get(start.story)?.where ?? '', root.person.name) : '';
    out.push({ mount: start.story, where });
  }
  return out;
}

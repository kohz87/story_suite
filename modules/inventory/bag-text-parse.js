// Reads the whole Bag text (H20; H22 Bag v4) → its groups, its items, its carriers, the limits it writes and the lines it cannot read, each
// with its line number (from 1). A header's levels below its root are carriers, then categories (bag-text-levels.js); a number on the last
// carrier is what it adds to its owner's limit, a number on a person is their base limit and on a place its cap. Pure.

import { readBagLine } from './bag-text-line.js';
import { purseLineOf } from './bag-text-purse.js';
import { rootOf } from './bag-text-roots.js';
import { rootKey, ownerKey } from './bag-text-root-names.js';
import { levelsOf, pathError, kindOfNew } from './bag-text-levels.js';
import { pathKey } from './bag-path-ops.js';
import { knownCarrier } from './carrier-names.js';
import { MAX_NEST } from './container-nest.js';
import { mountFinder, markMounts } from './bag-text-mounts.js';

const low = text => String(text ?? '').toLowerCase();

/** The key of a group: its root, its innermost carrier's key ('' for none) and its path (names compared without case). */
export const groupKey = (root, carrier, path) => `${rootKey(root)}\u0002${carrier ?? ''}\u0002${pathKey(path)}`;

// The carriers the headers give a number, by key → { number, line, name } (two passes, so a header may name a carrier given further down).
function declared(lines, ctx, known, isMount, fail) {
  const out = new Map();
  for (let pass = 0; pass < 2; pass += 1) {
    lines.forEach((line, index) => {
      if (line.kind !== 'header' || line.number === null) return;
      const read = rootOf(line.levels, ctx, line.number);
      if (read.error || !read.below.length) return;
      const { chain, numbered } = levelsOf(ownerKey(read.root), read.below, line.number, key => out.has(key) || known.has(key), isMount);
      if (!numbered) return;
      const { key, name } = chain.at(-1);
      const had = out.get(key);
      if (!had) out.set(key, { number: line.number, line: index + 1, name });
      else if (pass === 0 && had.line !== index + 1 && had.number !== line.number) fail(index, `${name} already has ${had.number} on line ${had.line}: give it one number.`);
    });
  }
  return out;
}

/**
 * `text` → `{ groups, items, errors, carriers, limits, caps, purse }`. `purse`: the purse line (H25, "Purse: 4 s") as `{ line, text }`, or
 * null when none is written; a second one is an error. A group: `{ line, root, owner, chain, carrier, path, key, number, items }`
 * (`chain` its carriers' keys from the outermost, `carrier` the innermost or null). An item: `{ line, name, qty, note, rarity, root, owner,
 * carrier, path, key }` (rarity: the one its name ends with, or null). `carriers`: Map key → `{ key, name, owner, root, parent, line, carry, explicit, kind }`. `limits`: Map owner →
 * `{ value, line }` (a person's base); `caps`: Map place key → `{ place, value, line }`. An error: `{ line, message }`. `ctx` = `{ reader,
 * people, known, mounts }`: `known` is a Map key → `{ carry, kind }` of the carriers the Bag has (the start text's); `mounts` the story's
 * mounts as bagText answers them: a carrier that is one has `story` (its name).
 */
export function parseBagText(text, ctx = {}) {
  const lines = String(text ?? '').split(/\r?\n/).map(raw => (purseLineOf(raw) === null ? readBagLine(raw) : { kind: 'purse', text: purseLineOf(raw) }));
  const known = ctx.known instanceof Map ? ctx.known : new Map();
  const errors = [];
  const fail = (index, message) => errors.push({ line: index + 1, message: `Line ${index + 1}: ${message}` });
  const find = mountFinder(ctx.mounts);
  const isMount = name => find(name) !== null;
  const numbers = declared(lines, ctx, known, isMount, fail);
  const groups = [];
  const items = [];
  const carriers = new Map();
  const limits = new Map();
  const caps = new Map();
  const once = (map, key, value, index, what) => {
    const had = map.get(key);
    if (had && had.value !== value) fail(index, `${what} already has ${had.value} on line ${had.line}: give it one number.`);
    else if (!had) map.set(key, { value, line: index + 1 });
    return map.get(key);
  };
  let group = null;
  let broken = false;
  let purse = null;
  lines.forEach((line, index) => {
    if (line.kind === 'blank') return;
    if (line.kind === 'purse') {
      if (purse) fail(index, `Purse: the purse is on line ${purse.line} already.`);
      else purse = { line: index + 1, text: line.text };
      return;
    }
    if (line.kind === 'bad') { fail(index, line.message); return; }
    if (line.kind === 'header') {
      const read = rootOf(line.levels, ctx, line.number);
      const owner = read.error ? '' : ownerKey(read.root);
      const levels = read.error ? null : levelsOf(owner, read.below, line.number, key => numbers.has(key) || known.has(key), isMount);
      const wrong = read.error ?? pathError(levels.path) ?? '';
      let message = wrong;
      if (!message && levels.chain.length > MAX_NEST) message = `bags sit at most ${MAX_NEST} deep, like [Inventory > ${ctx.reader || 'You'} > Leather pack > Pouch | 2].`;
      if (!message && line.number !== null && !read.below.length && read.root.kind === 'carried' && read.root.legacy) message = `Carried takes no number: a person's limit goes on their Inventory, like [Inventory > ${ctx.reader || 'You'} | ${line.number || 30}].`;
      if (!message && line.number !== null && !read.below.length && read.root.sub) message = read.root.kind === 'keep' ? `Equipment is what ${read.root.person.name} wears or wields; it has no number.` : 'Equipment is what you wear or wield; it has no number.';
      if (!message && line.number !== null && read.below.length && !levels.numbered) message = `a number goes on a bag or mount, right under its owner or in another bag: not under a group like ${levels.path[0]}.`;
      if (!message && line.number === 0 && !read.below.length && read.root.kind !== 'asset') message = 'a person\'s limit is a whole number from 1, like 30.';
      if (message) { fail(index, message); group = null; broken = true; return; }
      broken = false;
      if (line.number !== null && !read.below.length) {
        if (read.root.kind === 'asset') once(caps, low(read.root.place), line.number, index, read.root.place).place ??= read.root.place;
        else once(limits, owner, line.number, index, read.root.kind === 'keep' ? read.root.person.name : 'Your limit');
      }
      levels.chain.forEach((link, depth) => {
        if (carriers.has(link.key)) return;
        const said = numbers.get(link.key);
        const had = known.get(link.key);
        const parent = depth ? levels.chain[depth - 1].key : null;
        carriers.set(link.key, {
          key: link.key, name: link.name, owner, root: read.root, parent, line: said?.line ?? index + 1,
          carry: said?.number ?? had?.carry ?? knownCarrier(link.name)?.carry ?? 0, explicit: Boolean(said),
          kind: had?.kind ?? kindOfNew(link.name, read.root.kind === 'carried' && !read.root.legacy ? 'inventory' : read.root.kind, Boolean(parent)),
        });
      });
      const carrier = levels.chain.at(-1)?.key ?? null;
      group = { line: index + 1, root: read.root, owner, chain: levels.chain.map(link => link.key), carrier, path: levels.path, key: groupKey(read.root, carrier, levels.path), number: line.number, items: [] };
      groups.push(group);
      return;
    }
    if (!group) {
      // (an item under a header that could not be read is not marked again: the header is)
      if (!broken) fail(index, 'put a group header above this item, like [Inventory > You].');
      return;
    }
    const item = { line: index + 1, name: line.name, qty: line.qty, note: line.note, rarity: line.rarity ?? null, root: group.root, owner: group.owner, carrier: group.carrier, path: group.path, key: group.key };
    group.items.push(item);
    items.push(item);
  });
  markMounts({ carriers, groups }, find, fail);
  return { groups, items, errors: errors.sort((a, b) => a.line - b.line), carriers, limits, caps, purse };
}

// Reads the whole Bag text (H20; H22 Bag v4) → its groups, its items, its carriers, the limits it writes and the lines it cannot read, each
// with its line number (from 1). A header's levels below its root are carriers, then categories (bag-text-levels.js); a number on the last
// carrier is what it adds to its owner's limit, a number on a person is their base limit and on a place its cap. Pure.

import { readBagLine } from './bag-text-line.js';
import { purseLineOf } from './bag-text-purse.js';
import { rootOf } from './bag-text-roots.js';
import { rootKey, ownerKey, plainName } from './bag-text-root-names.js';
import { levelsOf, pathError, kindOfNew } from './bag-text-levels.js';
import { pathKey } from './bag-path-ops.js';
import { knownCarrier } from './carrier-names.js';
import { MAX_NEST } from './container-nest.js';
import { BASES_MAX } from './state-parts/limits-check.js';
import { mountFinder, markMounts } from './bag-text-mounts.js';

const low = text => String(text ?? '').toLowerCase();

/** The key of a group: its root (for a loose group), its innermost carrier's key ('' for none) and its path (names compared without case). */
// (a carrier's key says whose it is already: under any root of its owner it is the same group, so an old and a new text of one Bag agree)
export const groupKey = (root, carrier, path) => `${carrier ? '' : rootKey(root)}\u0002${carrier ?? ''}\u0002${pathKey(path)}`;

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
      if (!had) out.set(key, { number: line.number, line: index + 1, name, info: line.info ?? null });
      else if (pass === 0 && had.line !== index + 1 && had.number !== line.number) fail(index, `${name} already has ${had.number} on line ${had.line}: give it one number.`);
    });
  }
  return out;
}

/**
 * `text` → `{ groups, items, errors, carriers, limits, caps, bases, purse, purses }`. `purses`: Map companion's ID → theirs, the same way. `purse`: the purse line (H25, "Purse: 4 s") as `{ line, text }`, or
 * null when none is written; a second one is an error. A group: `{ line, root, owner, chain, carrier, path, key, number, items }`
 * (`chain` its carriers' keys from the outermost, `carrier` the innermost or null). An item: `{ line, name, qty, note, rarity, weight, root, owner,
 * carrier, path, key }` (rarity: the one its name ends with, or null; weight: the one written, or null). `carriers`: Map key → `{ key, name, plain (the name as stored: "Equipment (2)" is Equipment), owner, root, parent, line, carry, explicit, kind, info? }` (`info`: a story mount's `{ desc, age }`). `limits`: Map owner →
 * `{ value, line }` (a person's base); `caps`: Map place key → `{ place, value, line }`. An error: `{ line, message }`. `ctx` = `{ reader,
 * people, known, mounts }`: `known` is a Map key → `{ carry, kind, skill? }` of the carriers the Bag has (the start text's); `mounts` the story's
 * mounts as bagText answers them: a carrier that is one has `story` (its name). `roomy`: true for a text the Bag wrote, or the Set of its
 * lines (trimmed) that keep their length when written again unchanged (readBagLine's).
 */
export function parseBagText(text, ctx = {}) {
  const roomy = raw => ctx.roomy === true || (ctx.roomy instanceof Set && ctx.roomy.has(String(raw).trim()));
  const lines = String(text ?? '').split(/\r?\n/).map(raw => (purseLineOf(raw) === null ? readBagLine(raw, { roomy: roomy(raw) }) : { kind: 'purse', text: purseLineOf(raw) }));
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
  const bases = new Map();
  const once = (map, key, value, index, what) => {
    const had = map.get(key);
    if (had && had.value !== value) fail(index, `${what} already has ${had.value} on line ${had.line}: give it one number.`);
    else if (!had) map.set(key, { value, line: index + 1 });
    return map.get(key);
  };
  let group = null;
  let broken = false;
  let purse = null;
  const purses = new Map();
  lines.forEach((line, index) => {
    if (line.kind === 'blank') return;
    if (line.kind === 'purse') {
      // (under a companion's header it is theirs)
      const whose = group?.root.kind === 'keep' ? group.root.person : null;
      if (whose) {
        if (purses.has(whose.id)) fail(index, `Purse: ${whose.name}'s purse is on line ${purses.get(whose.id).line} already.`);
        else purses.set(whose.id, { line: index + 1, text: line.text });
        return;
      }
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
      if (!message && line.number !== null && !read.below.length && read.root.person && read.root.kind === 'asset') message = `${read.root.person.name}'s things at a place have no number: a cap goes on [Place > ${read.root.place}].`;
      if (!message && line.number !== null && !read.below.length && read.root.sub) message = read.root.kind === 'keep' ? `Equipment is what ${read.root.person.name} wears or wields; it has no number.` : 'Equipment is what you wear or wield; it has no number.';
      if (!message && line.number !== null && read.below.length && !levels.numbered) message = `a number goes on a bag or mount, right under its owner or in another bag: not under a group like ${levels.path[0]}.`;
      if (!message && line.number === 0 && !read.below.length && read.root.kind !== 'asset') message = 'a person\'s limit is a whole number from 1, like 30.';
      if (message) { fail(index, message); group = null; broken = true; return; }
      broken = false;
      if (line.base) {
        if (read.root.kind !== 'asset' || read.root.person || read.below.length) { fail(index, 'only a place can be your base, like [Place > Cottage | base].'); group = null; broken = true; return; }
        if (!bases.has(low(read.root.place)) && bases.size >= BASES_MAX) { fail(index, `at most ${BASES_MAX} places can be your base.`); group = null; broken = true; return; }
        if (!bases.has(low(read.root.place))) bases.set(low(read.root.place), { place: read.root.place, line: index + 1 });
      }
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
          key: link.key, name: link.name, plain: depth ? link.name : plainName(link.name, read.root, ctx.people), owner, root: read.root, parent, line: said?.line ?? index + 1,
          carry: said?.number ?? had?.carry ?? knownCarrier(link.name)?.carry ?? 0, explicit: Boolean(said), ...(said?.info ? { info: said.info } : {}),
          kind: had?.kind ?? kindOfNew(link.name), ...(had?.skill ? { skill: had.skill } : {}),
        });
      });
      const carrier = levels.chain.at(-1)?.key ?? null;
      // (a category right under a person or a place written "Equipment (2)" is the category Equipment: bag-text-root-names.js plainName)
      const path = !levels.chain.length && levels.path.length ? [plainName(levels.path[0], read.root, ctx.people), ...levels.path.slice(1)] : levels.path;
      group = { line: index + 1, root: read.root, owner, chain: levels.chain.map(link => link.key), carrier, path, key: groupKey(read.root, carrier, path), number: line.number, items: [] };
      groups.push(group);
      return;
    }
    if (!group) {
      // (an item under a header that could not be read is not marked again: the header is)
      if (!broken) fail(index, 'put a group header above this item, like [Inventory > You].');
      return;
    }
    const item = { line: index + 1, name: line.name, qty: line.qty, note: line.note, rarity: line.rarity ?? null, weight: line.weight ?? null, root: group.root, owner: group.owner, carrier: group.carrier, path: group.path, key: group.key };
    group.items.push(item);
    items.push(item);
  });
  markMounts({ carriers, groups }, find, fail);
  return { groups, items, errors: errors.sort((a, b) => a.line - b.line), carriers, limits, caps, bases, purse, purses };
}

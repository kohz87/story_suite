// Reads the whole Bag text (H20) → its groups, its items and the lines it cannot read, each with its line number (from 1). A bag named by an
// "In <bag>" header is any item of the text that you carry (in Carried, in a bag, or worn). Pure.

import { readBagLine } from './bag-text-line.js';
import { rootOf, rootKey } from './bag-text-roots.js';
import { pathKey } from './bag-path-ops.js';

const low = text => String(text ?? '').toLowerCase();
const CARRY = new Set(['carried', 'in', 'worn']);

/** The key of a group: its root and its path (names compared without case). */
export const groupKey = (root, path) => `${rootKey(root)}\u0002${pathKey(path)}`;

/**
 * `text` → `{ groups, items, errors }`. A group: `{ line, root, path, key, items: [item] }`. An item: `{ line, name, qty, note, root, path,
 * key }` (its group's root, path and key). An error: `{ line, message }` (a sentence starting "Line N:"). `ctx` = `{ reader, people }` as
 * rootOf takes them. A line with an error is left out of the groups and items.
 */
export function parseBagText(text, ctx = {}) {
  const lines = String(text ?? '').split(/\r?\n/).map(raw => readBagLine(raw));
  const errors = [];
  const fail = (index, message) => errors.push({ line: index + 1, message: `Line ${index + 1}: ${message}` });
  // (first pass: what you carry, by name, for the "In <bag>" headers; a header that cannot be read counts as carrying nothing)
  const carried = new Map();
  let carrying = false;
  for (const line of lines) {
    if (line.kind === 'header') carrying = CARRY.has(rootOf(line.levels, { ...ctx, bags: () => 1 }).root?.kind);
    else if (line.kind === 'item' && carrying) carried.set(low(line.name), (carried.get(low(line.name)) ?? 0) + 1);
  }
  const bags = name => carried.get(low(name)) ?? 0;
  const groups = [];
  const items = [];
  let group = null;
  let broken = false;
  lines.forEach((line, index) => {
    if (line.kind === 'blank') return;
    if (line.kind === 'bad') {
      fail(index, line.message);
      return;
    }
    if (line.kind === 'header') {
      const read = rootOf(line.levels, { ...ctx, bags });
      if (read.error) {
        fail(index, read.error);
        group = null;
        broken = true;
        return;
      }
      broken = false;
      group = { line: index + 1, root: read.root, path: read.path, key: groupKey(read.root, read.path), items: [] };
      groups.push(group);
      return;
    }
    if (!group) {
      // (an item under a header that could not be read is not marked again: the header is)
      if (!broken) fail(index, 'put a group header above this item, like [Carried > Gear].');
      return;
    }
    const item = { line: index + 1, name: line.name, qty: line.qty, note: line.note, root: group.root, path: group.path, key: group.key };
    group.items.push(item);
    items.push(item);
  });
  return { groups, items, errors };
}

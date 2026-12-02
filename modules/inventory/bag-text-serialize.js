// The Bag as text (H20, the Inventory Block format): your worn things under [Equipment > you], each travelling companion's keepsakes under
// [Equipment > name], what you carry loose under [Carried > path], what is in each bag under [In bag > path], and what you left under
// [Left at > place > path]; a blank line between groups. Pure over the Bag Edit model (bag-table-model.js, people with their keepsakes).

import { headerText, itemText } from './bag-text-line.js';
import { rootLevels } from './bag-text-roots.js';
import { bagPathTree } from './bag-path-tree.js';
import { byTop } from './container-tree.js';

// (a name or note may not hold the text's own marks: a bar would split it, and a level may not hold ">")
const plain = text => String(text ?? '').replace(/\|/g, '/');
const level = text => String(text ?? '').replace(/>/g, '›');

// The groups of `rows` (each `{ path, ...}`) by path, in the Bag's order: `[{ path, rows }]`, a path with no rows left out.
function byPath(rows) {
  const tree = bagPathTree(rows);
  tree.groups.sort(byTop);
  const out = tree.items.length ? [{ path: [], rows: tree.items }] : [];
  const walk = node => {
    if (node.items.length) out.push({ path: node.path, rows: node.items });
    node.groups.forEach(walk);
  };
  tree.groups.forEach(walk);
  return out;
}

/**
 * `model` (`{ items, containers, people }`, people `[{ id, name, keepsakes }]`) → `{ text, refs }`. `refs[n]` is what line n + 1 shows:
 * `{ stack }` (an item of yours), `{ keep: { person, name } }` (a keepsake: the person's ID and the keepsake's name) or null (a header, a
 * blank line). `reader` names your worn group (You when there is none).
 */
export function bagText(model, { reader = '' } = {}) {
  const lines = [];
  const refs = [];
  const group = (root, path, entries) => {
    if (!entries.length) return;
    if (lines.length) { lines.push(''); refs.push(null); }
    lines.push(headerText([...rootLevels(root, reader), ...path].map(level)));
    refs.push(null);
    for (const entry of entries) {
      lines.push(itemText({ name: plain(entry.name), qty: entry.qty, note: plain(entry.note) }));
      refs.push(entry.ref);
    }
  };
  const items = model?.items ?? [];
  const row = item => ({ name: item.name, qty: item.qty, note: item.desc ?? '', ref: { stack: item.stack }, path: item.path ?? [] });
  group({ kind: 'worn' }, [], items.filter(item => item.place === null && item.worn !== null).map(row));
  for (const person of model?.people ?? []) {
    const kept = (person.keepsakes ?? []).map(entry => ({ name: entry.name, qty: 1, note: entry.description ?? '', ref: { keep: { person: person.id, name: entry.name } } }));
    group({ kind: 'keep', person: { id: person.id, name: person.name } }, [], kept);
  }
  const boxes = new Set((model?.containers ?? []).map(box => box.stack));
  // (an item whose container is not listed, one left at a place, say, is carried loose here, so no item drops out of the text)
  const loose = items.filter(item => item.place === null && item.worn === null && !boxes.has(item.inside));
  for (const part of byPath(loose.map(row))) group({ kind: 'carried' }, part.path, part.rows);
  const names = new Map(items.map(item => [item.stack, item.name]));
  for (const box of model?.containers ?? []) {
    const inside = items.filter(item => item.place === null && item.worn === null && item.inside === box.stack);
    for (const part of byPath(inside.map(row))) group({ kind: 'in', bag: plain(names.get(box.stack) ?? box.name) }, part.path, part.rows);
  }
  const places = [...new Set(items.filter(item => item.place !== null).map(item => item.place))].sort();
  for (const place of places) {
    for (const part of byPath(items.filter(item => item.place === place).map(row))) group({ kind: 'left', place }, part.path, part.rows);
  }
  return { text: lines.join('\n'), refs };
}

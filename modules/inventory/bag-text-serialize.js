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

// The name each of your bags is written with: its own, and for a second bag of the same name "Name (2)" (a number no item's name has), so
// an [In …] header names one bag. Others are left out (their own name).
function bagNames(items, containers) {
  const low = text => String(text ?? '').toLowerCase();
  const taken = new Set(items.map(item => low(item.name)));
  const seen = new Map();
  const out = new Map();
  for (const item of items) {
    if (item.place !== null || !containers.some(box => box.stack === item.stack)) continue;
    const count = (seen.get(low(item.name)) ?? 0) + 1;
    seen.set(low(item.name), count);
    if (count === 1) continue;
    let n = count;
    while (taken.has(low(`${item.name} (${n})`))) n += 1;
    taken.add(low(`${item.name} (${n})`));
    out.set(item.stack, `${item.name} (${n})`);
  }
  return out;
}

/**
 * `model` (`{ items, containers, people }`, people `[{ id, name, keepsakes }]`) → `{ text, refs }`. `refs[n]` is what line n + 1 shows:
 * `{ stack }` (an item of yours), `{ keep: { person, name } }` (a keepsake: the person's ID and the keepsake's name) or null (a header, a
 * blank line). `reader` names your worn group (You when there is none, or when a traveller has that name). Bags that share a name are told
 * apart by a number: the second is written "Leather pack (2)", and its line and its [In …] headers carry that name.
 */
export function bagText(model, { reader = '' } = {}) {
  const lines = [];
  const refs = [];
  const group = (root, path, entries) => {
    if (!entries.length) return;
    if (lines.length) { lines.push(''); refs.push(null); }
    lines.push(headerText([...rootLevels(root, reader, model?.people ?? []), ...path].map(level)));
    refs.push(null);
    for (const entry of entries) {
      lines.push(itemText({ name: plain(entry.name), qty: entry.qty, note: plain(entry.note) }));
      refs.push(entry.ref);
    }
  };
  const items = model?.items ?? [];
  const shown = bagNames(items, model?.containers ?? []);
  const row = item => ({ name: shown.get(item.stack) ?? item.name, qty: item.qty, note: item.desc ?? '', ref: { stack: item.stack }, path: item.path ?? [] });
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
    for (const part of byPath(inside.map(row))) group({ kind: 'in', bag: plain(shown.get(box.stack) ?? names.get(box.stack) ?? box.name) }, part.path, part.rows);
  }
  const places = [...new Set(items.filter(item => item.place !== null).map(item => item.place))].sort();
  for (const place of places) {
    for (const part of byPath(items.filter(item => item.place === place).map(row))) group({ kind: 'left', place }, part.path, part.rows);
  }
  return { text: lines.join('\n'), refs };
}

// The changes each matched, removed and added line of the Bag text makes (H20), in the shape of `inventory.bagEdit`: an item's name, count and
// note (its description), its group, and where it is (a move); a new item or bag; a deleted item; a keepsake taken back (and moved, changed
// or let go). New things are named `new:<ref>` so the moves and changes of the same Save can reach them. Pure.

import { wantedPath, samePath } from './bag-text-checks.js';

const low = text => String(text ?? '').toLowerCase();
const LOOSE = 'carried||';
const destKey = dest => `${dest.to}|${dest.container ?? ''}|${dest.to === 'left' ? low(dest.place) : dest.person ?? ''}`;

/**
 * `ctx` = `{ items (Map stack → model item), pairs, removed, added, bagLines (Map name → edited line carried), bagged (Set of bag names an
 * "In" header names), startBag(name) → the stack of the start text's bag line of that name }` → `{ payload, errors }` (payload null when
 * nothing changes).
 */
export function lineOps({ items, pairs, removed, added, bagLines, bagged, startBag = () => '' }) {
  const errors = [];
  const fail = (line, message) => errors.push({ line, message: `Line ${line}: ${message}` });
  const table = { add: [], edit: [], delete: [] };
  const containers = [];
  const moves = [];
  const takeBack = [];
  const ids = new Map();
  let made = 0;
  for (const [start, edited] of pairs) {
    if (start.ref?.stack) ids.set(edited, start.ref.stack);
    // (a keepsake that stays where it is needs no name in this Save)
    else if (start.ref?.keep && !(edited.root.kind === 'keep' && edited.root.person.id === start.ref.keep.person)) ids.set(edited, `new:t${made += 1}`);
  }
  for (const edited of added) ids.set(edited, `new:${bagged.has(low(edited.name)) ? 'c' : 'r'}${made += 1}`);
  const destOf = (root, bagOf) => {
    if (root.kind === 'carried') return { to: 'carried', container: '' };
    if (root.kind === 'in') return { to: 'carried', container: bagOf(root.bag) };
    if (root.kind === 'worn') return { to: 'worn' };
    if (root.kind === 'keep') return { to: 'give', person: root.person.id };
    return { to: 'left', place: root.place };
  };
  const nowBag = name => ids.get(bagLines.get(low(name))) ?? '';
  const edit = (stack, change) => { if (Object.keys(change).length) table.edit.push({ stack, ...change }); };
  const changes = (start, edited, was) => {
    const change = {};
    if (edited.name !== start.name) change.name = edited.name;
    if (edited.qty !== start.qty) change.qty = edited.qty;
    if (edited.note !== start.note) change.desc = edited.note;
    const want = wantedPath(edited);
    if (want !== null && !samePath(want, was)) change.path = want;
    return change;
  };
  for (const [start, edited] of pairs) {
    const id = ids.get(edited);
    const dest = destOf(edited.root, nowBag);
    if (edited.root.kind === 'keep' && edited.qty !== 1) fail(edited.line, 'a keepsake is one item: give one at a time.');
    if (start.ref?.keep) {
      const { person, name } = start.ref.keep;
      if (edited.root.kind === 'keep' && edited.root.person.id === person) {
        if (edited.name !== start.name || edited.qty !== start.qty || edited.note !== start.note) fail(edited.line, `${start.root.person.name} keeps this as it is; move it out of their Equipment to change it.`);
        continue;
      }
      const change = changes({ ...start, qty: 1 }, edited, null);
      const alone = destKey(dest) !== LOOSE || Object.keys(change).some(key => key !== 'path');
      takeBack.push({ ref: id.slice(4), person, name, ...(alone ? { alone: true } : {}) });
      edit(id, change);
      if (destKey(dest) !== LOOSE) moves.push({ stack: id, ...dest });
      continue;
    }
    const item = items.get(id);
    edit(id, changes(start, edited, wantedPath(start) ?? item?.path ?? []));
    if (destKey(dest) !== destKey(destOf(start.root, startBag))) moves.push({ stack: id, ...dest });
  }
  for (const start of removed) {
    if (start.ref?.keep) {
      takeBack.push({ ref: `t${made += 1}`, person: start.ref.keep.person, name: start.ref.keep.name, remove: true });
      continue;
    }
    const item = items.get(start.ref?.stack);
    if (!item) continue;
    // (worn gear is taken off first, in the same Save; a bag worn as a pack and a left item are deleted as they are)
    if (item.worn && item.worn !== 'bag' && item.place === null) moves.push({ stack: item.stack, to: 'carried', container: '' });
    table.delete.push(item.stack);
  }
  for (const edited of added) {
    const id = ids.get(edited);
    const dest = destOf(edited.root, nowBag);
    if (edited.root.kind === 'keep' && edited.qty !== 1) fail(edited.line, 'a keepsake is one item: give one at a time.');
    if (id.startsWith('new:c')) {
      if (edited.qty !== 1) fail(edited.line, `a bag is one item: give ${edited.name} the count 1.`);
      containers.push({ ref: id.slice(4), name: edited.name });
      edit(id, { ...(edited.note ? { desc: edited.note } : {}), ...(wantedPath(edited)?.length ? { path: wantedPath(edited) } : {}) });
    } else {
      table.add.push({ ref: id.slice(4), name: edited.name, qty: edited.qty, desc: edited.note, path: wantedPath(edited) ?? [] });
    }
    if (destKey(dest) !== LOOSE) moves.push({ stack: id, ...dest });
  }
  const payload = {};
  if (containers.length) payload.containers = { add: containers };
  if (takeBack.length) payload.takeBack = takeBack;
  if (table.add.length || table.edit.length || table.delete.length) payload.table = table;
  if (moves.length) payload.moves = moves;
  return { payload: errors.length || !Object.keys(payload).length ? null : payload, errors };
}

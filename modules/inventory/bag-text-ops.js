// The changes each matched, removed and added line of the Bag text makes (H20; H22 Bag v4), in the shape of `inventory.bagEdit`: an item's
// name, count, rarity, weight and note (its description), its group, and where it is (a move: loose, in or on a carrier, worn, given, or at a place); a new
// item; a deleted item; a keepsake taken back (and moved, changed or let go). New things are named `new:<ref>` so the moves and changes of
// the same Save can reach them. The carriers' own changes are bag-text-carriers.js's. Pure.

import { wantedPath, samePath, isMore } from './bag-text-checks.js';
import { noWeight } from './bag-text-weight.js';

const low = text => String(text ?? '').toLowerCase();
const LOOSE = 'carried|||||';
const destKey = dest => `${dest.to}|${dest.container ?? ''}|${dest.to === 'left' ? low(dest.place) : ''}|${dest.person ?? ''}|${dest.owner ?? ''}|${dest.mount ?? ''}`;

/** The id a story mount's header has among the carriers' (`mount:<row key>`), and the mount's key from such an id or null. */
export const mountId = key => `mount:${key}`;
export const mountOfId = id => (typeof id === 'string' && id.startsWith('mount:') ? id.slice(6) : null);

// A line under a companion's Equipment (not their Inventory, not in a carrier): a keepsake of theirs, or a stack of theirs that is worn.
const isKeepsakeLine = item => item.root.kind === 'keep' && !item.root.inventory && !item.carrier;

// Whose the item becomes when a keepsake is taken back to it: a person's Inventory or a place group of theirs, or a bag of theirs (the bag's owner): never held to your limit.
const ownerOf = (item, dest) => dest.owner ?? (item.carrier && item.root.kind !== 'asset' ? item.root.person?.id : undefined);

/** Where a line's item is: by its group's root and carrier (`carrierId(key)` the carrier's stack). */
export function lineDest(item, carrierId) {
  if (item.carrier) {
    const container = carrierId(item.carrier) ?? '';
    // (under a story mount's header it is loaded on that mount, whatever the root: with the party or stabled)
    if (mountOfId(container)) return { to: 'carried', mount: mountOfId(container) };
    return item.root.kind === 'asset' ? { to: 'left', place: item.root.place, container, ...(item.root.person ? { owner: item.root.person.id } : {}) } : { to: 'carried', container };
  }
  if (item.root.kind === 'carried') return { to: 'carried', container: '' };
  if (item.root.kind === 'worn') return { to: 'worn' };
  if (item.root.kind === 'keep') return item.root.inventory ? { to: 'carried', container: '', owner: item.root.person.id } : { to: 'give', person: item.root.person.id };
  return { to: 'left', place: item.root.place, ...(item.root.person ? { owner: item.root.person.id } : {}) };
}

/**
 * `ctx` = `{ items (Map stack → model item), pairs, removed, added, ids (Map edited carrier key → stack), startIds (Map start carrier key →
 * stack) }` → `{ table, moves, takeBack, errors }`.
 */
export function lineOps({ items, pairs, removed, added, ids, startIds }) {
  const errors = [];
  const fail = (line, message) => errors.push({ line, message: `Line ${line}: ${message}` });
  const table = { add: [], edit: [], delete: [] };
  const moves = [];
  const takeBack = [];
  const lineIds = new Map();
  let made = 0;
  const keeps = (item, person) => isKeepsakeLine(item) && item.root.person.id === person;
  for (const [start, edited] of pairs) {
    if (start.ref?.stack) lineIds.set(edited, start.ref.stack);
    // (a keepsake that stays where it is needs no name in this Save)
    else if (start.ref?.keep && !keeps(edited, start.ref.keep.person)) lineIds.set(edited, `new:t${made += 1}`);
  }
  for (const edited of added) lineIds.set(edited, `new:r${made += 1}`);
  const nowDest = item => lineDest(item, key => ids.get(key));
  const edit = (stack, change) => { if (Object.keys(change).length) table.edit.push({ stack, ...change }); };
  const changes = (start, edited, was) => {
    const change = {};
    if (edited.name !== start.name) change.name = edited.name;
    if (edited.qty !== start.qty) change.qty = edited.qty;
    if (edited.note !== start.note) change.desc = edited.note;
    // (H26: a rarity written at the end of the name sets it; a name with none keeps the one it has)
    if (edited.rarity && edited.rarity !== (start.rarity ?? 'common')) change.rarity = edited.rarity;
    // (what one weighs, its definition's: null puts it back to the default; with a new name it is said again, as the name may be one the Bag used before, whose definition has its own)
    if ((edited.weight ?? null) !== (start.weight ?? null) || (change.name !== undefined && edited.weight != null)) change.weight = edited.weight ?? null;
    const want = wantedPath(edited);
    if (want !== null && !samePath(want, was)) change.path = want;
    return change;
  };
  const oneKeepsake = edited => { if (isKeepsakeLine(edited) && (edited.whole ?? edited.qty) !== 1) fail(edited.line, 'a keepsake is one item: give one at a time.'); };
  const mayWeigh = (edited, item, dest) => { const why = edited.weight == null ? '' : noWeight(edited, item, items.values(), dest.to === 'give'); if (why) fail(edited.line, why); };
  for (const [start, edited] of pairs) {
    const id = lineIds.get(edited);
    const dest = nowDest(edited);
    if (start.ref?.keep) {
      oneKeepsake(edited);
      const { person, name } = start.ref.keep;
      if (keeps(edited, person)) {
        const rerated = edited.rarity && edited.rarity !== (start.rarity ?? 'common');
        if (edited.name !== start.name || edited.qty !== start.qty || edited.note !== start.note || rerated || edited.weight != null) fail(edited.line, `${start.root.person.name} keeps this as it is; move it out of their Equipment to change it.`);
        continue;
      }
      mayWeigh(edited, null, dest);
      const change = changes({ ...start, qty: 1 }, edited, []);
      const alone = destKey(dest) !== LOOSE || Object.keys(change).some(key => key !== 'path');
      takeBack.push({ ref: id.slice(4), person, name, ...(alone ? { alone: true } : {}), ...(ownerOf(edited, dest) ? { owner: ownerOf(edited, dest) } : {}) });
      edit(id, change);
      if (destKey(dest) !== LOOSE) moves.push({ stack: id, ...dest });
      continue;
    }
    const item = items.get(id);
    const gives = dest.to === 'give' && destKey(dest) !== destKey(lineDest(start, key => startIds.get(key)));
    if ((edited.weight ?? null) !== (start.weight ?? null)) mayWeigh(edited, item, gives ? dest : {});
    edit(id, changes(start, edited, wantedPath(start) ?? item?.ownPath ?? []));
    // (a line that stays in the same carrier goes where its carrier goes)
    const stays = start.carrier && edited.carrier && startIds.get(start.carrier) === ids.get(edited.carrier);
    if (!stays && destKey(dest) !== destKey(lineDest(start, key => startIds.get(key)))) {
      // (only a line that becomes a keepsake is one item: a stack of theirs that stays under their Equipment may be more)
      oneKeepsake(edited);
      moves.push({ stack: id, ...dest });
    }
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
    const id = lineIds.get(edited);
    const dest = nowDest(edited);
    oneKeepsake(edited);
    mayWeigh(edited, null, dest);
    const more = pairs.some(pair => isMore(pair, edited));
    table.add.push({ ref: id.slice(4), name: edited.name, qty: edited.qty, desc: edited.note, path: wantedPath(edited) ?? [], ...(edited.rarity && edited.rarity !== 'common' ? { rarity: edited.rarity } : {}), ...(more ? { more: true } : edited.weight != null ? { weight: edited.weight } : {}) });
    if (destKey(dest) !== LOOSE) moves.push({ stack: id, ...dest });
  }
  return { table, moves, takeBack, errors };
}

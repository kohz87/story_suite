// The Bag as text (H20; H22 Bag v4): [Carried] with what you carry loose (by category), each bag you carry as [Carried > Leather pack | 10]
// with what is in it; [Equipment > you] with what you wear, and your mounts and carts below it; each travelling companion's [Equipment > Ys |
// 30] with their keepsakes and their carriers; and each place as [Assets > place] with what is there, a stabled mount with its load. A
// carrier's header carries its number the first time; a blank line between groups. The story's own mounts and carts (`storyMounts`) are
// headers too, after the carriers of whoever has them or of their place (bag-text-mounts.js). Pure over the Bag Edit model (bag-table-model.js).

import { headerText, itemText } from './bag-text-line.js';
import { rootLevels } from './bag-text-roots.js';
import { bagPathTree } from './bag-path-tree.js';
import { byTop } from './container-tree.js';
import { PERSON_BASE } from './load-people.js';
import { BAG_PLACE } from './state.js';
import { mountHeaders } from './bag-text-mounts.js';
import { purseWords } from './bag-text-purse.js';

// (a name or note may not hold the text's own marks: a bar would split it, and a level may not hold ">")
const plain = text => String(text ?? '').replace(/\|/g, '/');
const level = text => String(text ?? '').replace(/>/g, '›');
const low = text => String(text ?? '').toLowerCase();

// The groups of `rows` (each `{ path, ...}`) by path, in the Bag's order: `[{ path, rows }]`, the rows with no path first.
function byPath(rows) {
  const tree = bagPathTree(rows);
  tree.groups.sort(byTop);
  const out = [{ path: [], rows: tree.items }];
  const walk = node => {
    if (node.items.length) out.push({ path: node.path, rows: node.items });
    node.groups.forEach(walk);
  };
  tree.groups.forEach(walk);
  return out;
}

// The name each carrier is written with: its own, and for a second of the same name beside it "Name (2)" (a number no item's name has).
function carrierNames(items, isCarrier, parentOf) {
  const taken = new Set(items.map(item => low(item.name)));
  const seen = new Map();
  const out = new Map();
  for (const item of items.filter(isCarrier)) {
    const key = `${item.owner}|${item.place ?? ''}|${parentOf(item) ?? ''}|${low(item.name)}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count === 1) continue;
    let n = count;
    while (taken.has(low(`${item.name} (${n})`))) n += 1;
    taken.add(low(`${item.name} (${n})`));
    out.set(item.stack, `${item.name} (${n})`);
  }
  return out;
}

/**
 * `model` (`{ items, people, limits?, caps?, purse?, currency? }`; items with `owner`, `carrier`, `ownPath`; people `[{ id, name, keepsakes }]`) → `{ text,
 * refs }`. `refs[n]` is what line n + 1 shows: `{ stack }` (an item), `{ keep: { person, name } }` (a keepsake), `{ carrier: stack }` (the
 * header that makes a carrier), `{ mount: name }` (a story mount's header) or null (the purse line too: H25, first when `purse` is a
 * number). `reader` names your Equipment group (You when there is none, or when a traveller has that name). With story mounts the answer
 * also has `mounts` (mountHeaders'), which parseBagText needs to know their headers.
 */
export function bagText(model, { reader = '' } = {}) {
  const lines = [];
  const refs = [];
  const people = model?.people ?? [];
  const items = model?.items ?? [];
  const byStack = new Map(items.map(item => [item.stack, item]));
  const parentOf = item => (item.inside && byStack.has(item.inside) ? item.inside : null);
  const isCarrier = item => Boolean(item.carrier);
  const shown = carrierNames(items, isCarrier, parentOf);
  const nameOf = item => plain(shown.get(item.stack) ?? item.name);
  const header = (levels, number, ref = null) => {
    if (lines.length) { lines.push(''); refs.push(null); }
    lines.push(headerText(levels.map(level), number));
    refs.push(ref);
  };
  const rows = entries => entries.forEach(entry => { lines.push(itemText(entry)); refs.push(entry.ref); });
  const row = item => ({ name: nameOf(item), qty: item.qty, note: plain(item.desc ?? ''), rarity: item.rarity ?? null, ref: { stack: item.stack }, path: item.ownPath ?? [] });
  // A group: its own header (when it holds loose things with no path, has a number, or must be written: `always`), each path of its loose
  // things under a header of its own, then its carriers.
  const holding = (base, list, { number = null, always = false, ref = null } = {}) => {
    const parts = byPath(list.filter(item => !isCarrier(item)).map(row));
    if (parts[0].rows.length || number !== null || always) header(base, number, ref);
    parts.forEach((part, n) => {
      if (n > 0) header([...base, ...part.path], null);
      rows(part.rows);
    });
    for (const box of list.filter(isCarrier)) carrier(base, box);
  };
  const carrier = (base, box) => {
    const levels = [...base, nameOf(box)];
    holding(levels, items.filter(item => parentOf(item) === box.stack), { number: box.carrier.carry, always: true, ref: { carrier: box.stack } });
  };
  const mounts = mountHeaders(model?.storyMounts, [...items.map(item => item.name), ...items.map(nameOf), ...items.flatMap(item => (item.ownPath ?? []).slice(0, 1))]);
  // (a story mount's header holds what is loaded on it, `on`: its loose things and its bags with theirs)
  const storyMounts = (base, here) => mounts.filter(here).forEach(mount => holding([...base, mount.shown], items.filter(item => item.mount === mount.key && top(item)), { number: mount.carry, always: true, ref: { mount: mount.name } }));
  const withOwner = owner => mount => mount.place === null && mount.owner === owner;
  // (H25: the purse first, as the card shows it, when the model has one)
  if (Number.isFinite(model?.purse)) { lines.push(`Purse: ${purseWords(model.purse, model.currency)}`); refs.push(null); }
  const top = item => !parentOf(item);
  const mine = items.filter(item => item.owner === 'party' && item.place === null && !item.mount);
  const wornHere = item => item.worn !== null && item.worn !== BAG_PLACE;
  // Carried: the loose things, then each bag you carry (a bag worn in a gear slot of its own, or a mount, is under your Equipment).
  const carriedBox = item => isCarrier(item) && item.carrier.kind === 'bag' && !wornHere(item);
  const carried = mine.filter(item => top(item) && (carriedBox(item) || (!isCarrier(item) && !wornHere(item))));
  holding(['Carried'], carried, { always: !carried.length });
  const you = rootLevels({ kind: 'worn' }, reader, people);
  header(you, model?.limits?.party ?? null);
  rows(mine.filter(item => top(item) && wornHere(item) && !isCarrier(item)).map(item => ({ ...row(item), path: [] })));
  for (const box of mine.filter(item => top(item) && isCarrier(item) && !carriedBox(item))) carrier(you, box);
  storyMounts(you, withOwner('party'));
  for (const person of people) {
    const levels = rootLevels({ kind: 'keep', person }, reader, people);
    header(levels, model?.limits?.[person.id] ?? PERSON_BASE);
    rows((person.keepsakes ?? []).map(entry => ({ name: plain(entry.name), qty: 1, note: plain(entry.description ?? ''), ref: { keep: { person: person.id, name: entry.name } } })));
    for (const box of items.filter(item => item.owner === person.id && item.place === null && top(item) && isCarrier(item))) carrier(levels, box);
    storyMounts(levels, withOwner(person.id));
  }
  const stabled = mounts.map(mount => mount.place).filter(place => place !== null);
  const places = [...new Set([...items.filter(item => item.place !== null).map(item => item.place), ...Object.keys(model?.caps ?? {}), ...stabled])].sort();
  // (a place that only holds carriers, a stabled mule, is written by their headers alone)
  for (const place of places) {
    const base = rootLevels({ kind: 'asset', place });
    holding(base, items.filter(item => item.place === place && top(item)), { number: model?.caps?.[place] ?? null });
    storyMounts(base, mount => mount.place === place);
  }
  return { text: lines.join('\n'), refs, ...(mounts.length ? { mounts } : {}) };
}

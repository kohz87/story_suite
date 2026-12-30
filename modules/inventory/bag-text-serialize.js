// The Bag as text (H20; H22 Bag v4; grouped by person): the reader's [Inventory > Rav | 40] with what they carry loose (by category), [Inventory >
// Rav > Equipment] with what they wear or wield, then each bag and mount they have as [Inventory > Rav > Leather pack | 10] with what is in it;
// each travelling companion the same way (their Inventory with what they own, their Equipment with their keepsakes, their carriers); and each
// place as [Place > place] with what is there, a stabled mount with its load. A carrier's header carries its number the first time; a blank
// line between groups. The story's own mounts and carts (`storyMounts`) are headers too, after the carriers of whoever has them or of their
// place (bag-text-mounts.js). Pure over the Bag Edit model (bag-table-model.js).

import { headerText, itemText } from './bag-text-line.js';
import { rootLevels } from './bag-text-root-names.js';
import { bagPathTree } from './bag-path-tree.js';
import { byTop } from './container-tree.js';
import { PERSON_BASE } from './load-people.js';
import { BAG_PLACE } from './state.js';
import { mountHeaders } from './bag-text-mounts.js';
import { purseWords } from './bag-text-purse.js';
import { joinPiles } from './bag-text-piles.js';

// (a name or note may not hold the text's own marks: a bar would split it, and a level may not hold ">")
const plain = text => String(text ?? '').replace(/\|/g, '/');
const level = text => String(text ?? '').replace(/>/g, '›');
const low = text => String(text ?? '').toLowerCase();
const EQUIPMENT = new Set(['equipment']);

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
// ("Equipment" under a person is what they wear, and a level under a place named like a traveller is that person's things, so a bag or mount of
// that name there is written "Name (2)"; the same name under two owners is two carriers, written plain)
function carrierNames(items, isCarrier, parentOf, travellers = new Set()) {
  const taken = new Set(items.map(item => low(item.name)));
  const seen = new Map();
  const out = new Map();
  for (const item of items.filter(isCarrier)) {
    const key = `${item.owner}|${item.place ?? ''}|${parentOf(item) ?? ''}|${low(item.name)}`;
    const reserved = parentOf(item) === null && (item.place === null ? low(item.name) === 'equipment' : item.owner === 'party' && travellers.has(low(item.name)));
    const count = (seen.get(key) ?? (reserved ? 1 : 0)) + 1;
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
 * `model` (`{ items, people, limits?, caps?, bases?, purse?, currency? }`; items with `owner`, `carrier`, `ownPath`; people `[{ id, name, keepsakes, purse? }]`) → `{ text,
 * refs }`. `refs[n]` is what line n + 1 shows: `{ stack }` (an item; with `pile`, `[{ stack }]`, when alike pieces of gear are one line), `{ keep: { person, name } }` (a keepsake), `{ carrier: stack }` (the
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
  const names = new Set(people.map(person => low(person.name)));
  const shown = carrierNames(items, isCarrier, parentOf, names);
  const nameOf = item => plain(shown.get(item.stack) ?? item.name);
  const header = (levels, number, ref = null, base = false, info = null) => {
    if (lines.length) { lines.push(''); refs.push(null); }
    lines.push(headerText(levels.map(level), number, base, info));
    refs.push(ref);
  };
  const rows = entries => entries.forEach(entry => { lines.push(itemText(entry)); refs.push(entry.ref); });
  // (a category called Equipment right under a person would read as what they wear: it is written "Equipment (2)")
  const pathOf = (item, reserve) => (item.ownPath ?? []).map((name, n) => (reserve && n === 0 && reserve.has(low(name)) ? `${name} (2)` : name));
  const row = (item, reserve = null) => ({ name: nameOf(item), qty: item.qty, note: plain(item.desc ?? ''), rarity: item.rarity ?? null, weight: item.ownWeight ?? null, ref: { stack: item.stack }, path: pathOf(item, reserve), ...(item.piece ? { pile: item.pile, piece: true } : {}) });
  // A group: its own header (when it holds loose things with no path, has a number, or must be written: `always`), each path of its loose
  // things under a header of its own; `holding` then its carriers.
  const loose = (base, list, { number = null, always = false, ref = null, reserve = null, mark = false, info = null } = {}) => {
    const parts = byPath(list.filter(item => !isCarrier(item)).map(item => row(item, reserve)));
    if (parts[0].rows.length || number !== null || always || mark) header(base, number, ref, mark, info);
    parts.forEach((part, n) => {
      if (n > 0) header([...base, ...part.path], null);
      rows(joinPiles(part.rows));
    });
  };
  const holding = (base, list, opts = {}) => {
    loose(base, list, opts);
    for (const box of list.filter(isCarrier)) carrier(base, box);
  };
  const carrier = (base, box) => {
    const levels = [...base, nameOf(box)];
    holding(levels, items.filter(item => parentOf(item) === box.stack), { number: box.carrier.carry, always: true, ref: { carrier: box.stack } });
  };
  const mounts = mountHeaders(model?.storyMounts, ['Equipment', ...people.map(person => person.name), ...items.map(item => item.name), ...items.map(nameOf), ...items.flatMap(item => (item.ownPath ?? []).slice(0, 1))]);
  // (a story mount's header holds what is loaded on it, `on`: its loose things and its bags with theirs)
  const storyMounts = (base, here) => mounts.filter(here).forEach(mount => holding([...base, mount.shown], items.filter(item => item.mount === mount.key && top(item)), { number: mount.carry, always: true, ref: { mount: mount.name }, info: { desc: mount.desc, age: mount.age } }));
  const withOwner = owner => mount => mount.place === null && mount.owner === owner;
  // (H25: the purse first, as the card shows it, when the model has one)
  if (Number.isFinite(model?.purse)) { lines.push(`Purse: ${purseWords(model.purse, model.currency)}`); refs.push(null); }
  const top = item => !parentOf(item);
  const mine = items.filter(item => item.owner === 'party' && item.place === null && !item.mount);
  const wornHere = item => item.worn !== null && item.worn !== BAG_PLACE;
  // One person's groups: their Inventory (the loose things, by category; its number their limit), their Equipment (what they wear or wield, a
  // companion's keepsakes), then the bags and mounts they have: bags first, then what is worn in a gear slot of its own and mounts.
  const person = (owned, levels, limit, keepsakes, lookup, purse = null) => {
    const here = owned.filter(item => top(item) && !item.mount);
    const bag = item => isCarrier(item) && item.carrier.kind === 'bag' && !wornHere(item);
    loose(levels.inventory, here.filter(item => !wornHere(item)), { number: limit, always: true, reserve: EQUIPMENT });
    header(levels.equipment, null);
    // (a companion's own purse, above what they wear and keep)
    if (Number.isFinite(purse)) { lines.push(`Purse: ${purseWords(purse, model.currency)}`); refs.push(null); }
    rows([...here.filter(item => wornHere(item) && !isCarrier(item)).map(item => ({ ...row(item), path: [] })), ...keepsakes]);
    for (const box of [...here.filter(bag), ...here.filter(item => isCarrier(item) && !bag(item))]) carrier(levels.inventory, box);
    storyMounts(levels.inventory, lookup);
  };
  const levelsOf = (inventory, equipment) => ({ inventory: rootLevels(inventory, reader, people), equipment: rootLevels(equipment, reader, people) });
  person(mine, levelsOf({ kind: 'carried' }, { kind: 'worn' }), model?.limits?.party ?? null, [], withOwner('party'));
  for (const who of people) {
    const keepsakes = (who.keepsakes ?? []).map(entry => ({ name: plain(entry.name), qty: 1, note: plain(entry.description ?? ''), ref: { keep: { person: who.id, name: entry.name } } }));
    person(items.filter(item => item.owner === who.id && item.place === null), levelsOf({ kind: 'keep', person: who, inventory: true }, { kind: 'keep', person: who }), model?.limits?.[who.id] ?? PERSON_BASE, keepsakes, withOwner(who.id), who.purse);
  }
  const bases = new Set((model?.bases ?? []).map(low));
  const stabled = mounts.map(mount => mount.place).filter(place => place !== null);
  const places = [...new Set([...items.filter(item => item.place !== null).map(item => item.place), ...Object.keys(model?.caps ?? {}), ...stabled, ...(model?.bases ?? []).filter(base => ![...items.map(item => item.place), ...stabled, ...Object.keys(model?.caps ?? {})].some(place => low(place) === low(base)))])].sort();
  // (a place that only holds carriers, a stabled mule, is written by their headers alone)
  for (const place of places) {
    const base = rootLevels({ kind: 'asset', place });
    const here = items.filter(item => item.place === place && top(item));
    holding(base, here.filter(item => item.owner === 'party'), { number: model?.caps?.[place] ?? null, reserve: names, mark: bases.has(low(place)) });
    storyMounts(base, mount => mount.place === place);
    // (a companion's own things at the place: [Place > place > Ys], written only when they have something there)
    for (const who of people) {
      const theirs = here.filter(item => item.owner === who.id);
      if (theirs.length) holding(rootLevels({ kind: 'asset', place, person: who }), theirs);
    }
  }
  return { text: lines.join('\n'), refs, ...(mounts.length ? { mounts } : {}) };
}

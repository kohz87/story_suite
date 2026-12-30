// The Bag as a tree (H22, Bag v4), as the Edit's preview and the Bag tab draw it: one group per person (you, then each companion) and one per
// place (Place › each place); inside a person the loose things as its rows, then Equipment and the categories, the bags and mounts they have, folded
// in, each with its level (a bag in a bag, a category in a bag), its rows and its tag ("bag 7 / 10", "mount 25 / 120", "mount 1 / 50, stabled"). Two headers of one
// place are one node, and the old roots ([Carried], [Equipment › person]) land in the same groups. A row (H26) carries its rarity when it is not
// common, and what the game reads it as ("armour" or "shield") when a person wears or holds it (in their Equipment, not in a carrier). Pure over
// parseBagText's answer.

import { rootLevels, rootKey, ownerKey } from './bag-text-root-names.js';
import { samePlace } from './reach.js';
import { sameSpot } from './near-spot.js';
import { heldWeights } from './bag-weigh.js';
import { gearRoleOf } from './gear-role.js';

const atHere = (here, place) => samePlace(here, place) || sameSpot(here, place);
const low = text => String(text ?? '').toLowerCase();

// The tag of a group: a person's base, a place's cap, whether you are there, and "Base" for a place the reader marked as theirs.
function topTag(group, { here }, isBase) {
  if (group.root.kind === 'asset') return [...(isBase ? [{ text: 'Base', tone: 'mark' }] : []), { text: atHere(here, group.root.place) ? 'here' : 'not here', tone: atHere(here, group.root.place) ? 'here' : 'away' }];
  return [];
}

// The tag of a carrier: what it holds against its room, "bag 31 / 40", "mount 45 / 120" ("bag +40" when the lines are not weighed), ", stabled" when it is at a place, ", from your skill Hollow" when a skill says its number; `over` when it holds more than its room (one with no room of its own is only a place to put things).
const carrierTag = (carrier, asset, held) => ({ text: `${carrier.kind} ${held === null ? `+${carrier.carry}` : `${held} / ${carrier.carry}`}${asset && carrier.kind === 'mount' ? ', stabled' : ''}${carrier.skill ? `, from your skill ${carrier.skill}` : ''}`, tone: 'car', ...(held !== null && carrier.carry > 0 && held > carrier.carry ? { over: true } : {}) });
// (its own weight, which is in its owner's load as its things' are)
const ownTag = own => (own > 0 ? [{ text: `weighs ${own}`, tone: 'own' }] : []);

/**
 * `parsed` (parseBagText's) → `[{ key, kind, title, tags, count, fresh, rows, subs }]`, a sub `{ key, title, level, carrier, tags, count,
 * fresh, rows, subs }` (`carrier`: `{ kind, carry }` or null for a category; `about`: a story mount's age and description, when it has any), a row `{ name, qty, note, line, level, rarity, role, where, weight?, each? }`
 * (a place's top also has `place` and `base` when the reader has marked a base; `rarity` null when common or not written; `role` 'armour', 'shield' or null; `where` the titles above it, "Rav › Equipment"). `ctx` = `{ reader,
 * people, here (the scene's place), fresh (Set of group keys new in this text), weigh (bag-weigh.js: each row gets its `weight` and what one weighs, `each`; each carrier's tag what it holds) }`. A top group with nothing in it is kept (its count 0).
 */
export function bagTree(parsed, { reader = '', people = [], here = '', fresh = new Set(), weigh = null } = {}) {
  const held = weigh ? heldWeights(parsed, weigh) : null;
  const tops = new Map();
  const topOf = group => {
    const asset = group.root.kind === 'asset';
    // (a companion's things at a place hang under the place, as a bar named for them)
    const placeRoot = asset ? { kind: 'asset', place: group.root.place } : group.root;
    const key = asset ? rootKey(placeRoot) : ownerKey(group.root);
    const levels = rootLevels(placeRoot, reader, people);
    if (!tops.has(key)) tops.set(key, { key, kind: asset ? 'asset' : group.root.kind === 'keep' ? 'keep' : 'carried', title: asset ? levels.join(' › ') : levels[1], tags: topTag(group, { here }, parsed.bases?.has(low(group.root.place))), count: 0, fresh: false, rows: [], subs: [], number: null,
      // (a place's top says its name, and with a base marked whether it is one: the Bag's "Left behind" group and its Remove all)
      ...(asset ? { place: group.root.place } : {}), ...(asset && parsed.bases?.size ? { base: parsed.bases.has(low(group.root.place)) } : {}) });
    return tops.get(key);
  };
  const subIn = (node, key, make) => {
    let sub = node.subs.find(row => row.key === key);
    if (!sub) { sub = { key, rows: [], subs: [], count: 0, fresh: false, ...make() }; node.subs.push(sub); }
    return sub;
  };
  for (const group of parsed?.groups ?? []) {
    const top = topOf(group);
    if (group.number !== null && !group.chain.length && !group.path.length) top.number = group.number;
    let node = top;
    let level = 0;
    const trail = [top];
    if (group.root.kind === 'asset' && group.root.person) {
      level += 1;
      node = subIn(node, `${top.key}\u0004who:${group.root.person.id}`, () => ({ title: group.root.person.name, level: 1, carrier: null, tags: [] }));
      trail.push(node);
    }
    // (what they wear or wield is a bar of its own under them; the bags and mounts under any root hang right under the person)
    const wears = (group.root.kind === 'worn' || group.root.kind === 'keep') && !group.root.inventory;
    if (wears && !group.chain.length && (group.items.length || group.path.length)) {
      level += 1;
      node = subIn(node, `${top.key}\u0005equipment`, () => ({ title: 'Equipment', level: 1, carrier: null, tags: [] }));
      trail.push(node);
    }
    for (const key of group.chain) {
      const carrier = parsed.carriers.get(key);
      level += 1;
      const at = level;
      node = subIn(node, key, () => ({ title: carrier.name, level: at, carrier: { kind: carrier.kind, carry: carrier.carry }, ...(carrier.info?.desc || carrier.info?.age ? { about: [carrier.info.age, carrier.info.desc].filter(Boolean).join(' · ') } : {}), tags: [carrierTag(carrier, group.root.kind === 'asset', held?.get(key) ?? null), ...ownTag(weigh?.carrier(carrier) ?? 0)] }));
      trail.push(node);
    }
    group.path.forEach(name => {
      level += 1;
      const at = level;
      node = subIn(node, `${node.key}\u0004${low(name)}`, () => ({ title: name, level: at, carrier: null, tags: [] }));
      trail.push(node);
    });
    if (fresh.has(group.key)) node.fresh = true;
    const worn = !group.carrier && wears;
    const where = trail.map(step => step.title).join(' › ');
    for (const item of group.items) {
      const rarity = item.rarity && item.rarity !== 'common' ? item.rarity : null;
      node.rows.push({ name: item.name, qty: item.qty, note: item.note, line: item.line, level, rarity, role: worn ? gearRoleOf(item.name) : null, where, ...(weigh?.item(item) ?? {}) });
      for (const step of trail) step.count += 1;
    }
  }
  // (a companion's purse, the first row of their Equipment, beside their keepsakes; no thing, so it is not counted)
  for (const [id, { line, text }] of parsed?.purses ?? []) {
    const top = tops.get(id);
    // (an empty one is a line of the text only)
    if (!top || !/[1-9]/.test(text)) continue;
    const kept = subIn(top, `${top.key}\u0005equipment`, () => ({ title: 'Equipment', level: 1, carrier: null, tags: [] }));
    kept.rows.unshift({ name: 'Purse', qty: '', note: text, line, level: 1, rarity: null, role: null, where: `${top.title} › Equipment`, purse: true });
  }
  for (const top of tops.values()) if (top.number !== null) top.tags.unshift({ text: `${top.kind === 'asset' ? 'cap' : 'base'} ${top.number}`, tone: 'base' });
  return [...tops.values()];
}

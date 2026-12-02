// What a carrier's name says (H22, Bag v4): the default number a known bag or mount name adds to its owner's limit, and whether the name is
// a mount's or a cart's. Only the head noun counts (the last word, before any " of "): "Brown mare" is a mount, "Horse feed" is not; "Leather
// pack" is a bag of 10. Mounts and carts are the gear's own table (gear/carry-parts/mount-kinds.js), bags the sizes below. Pure.

import { KIND_CARRY } from './gear/carry-parts/mount-kinds.js';

const BAG_CARRY = Object.freeze({ pouch: 2, satchel: 5, pack: 10, backpack: 10, sack: 10, knapsack: 10, rucksack: 10, haversack: 10 });
// (the words a mount or cart goes by that name no kind of the table: a horse's, or a plural)
const MOUNT_WORD = Object.freeze({
  mare: 'horse', stallion: 'horse', gelding: 'horse', steed: 'horse', charger: 'horse', palfrey: 'horse', destrier: 'horse', cob: 'horse', colt: 'horse',
  filly: 'horse', horses: 'horse', ponies: 'pony', mules: 'mule', donkeys: 'donkey', carts: 'cart', handcart: 'cart', wagons: 'wagon', boats: 'boat',
});

/** The head noun of a name, lower case ('' for none). */
export function headNoun(name) {
  const words = String(name ?? '').replace(/\([^)]*\)/g, ' ').split(/\sof\s/i)[0].toLowerCase().match(/[a-z]+/g);
  return words?.at(-1) ?? '';
}

/** What a mount or cart of this name carries by default (pony 30, horse 40, mule 50, cart 60, carriage 80, boat 100, wagon 150...), or null when the name is no mount's. */
export function mountCarry(name) {
  const noun = headNoun(name);
  const kind = MOUNT_WORD[noun] ?? noun;
  return Object.hasOwn(KIND_CARRY, kind) ? KIND_CARRY[kind] : null;
}

/** What a bag of this name carries by default (pouch 2, satchel 5, pack, backpack or sack 10), or null when the name is no known bag's. */
export function bagCarry(name) {
  const noun = headNoun(name);
  return Object.hasOwn(BAG_CARRY, noun) ? BAG_CARRY[noun] : null;
}

/** The default of a known carrier name, `{ kind: 'bag' | 'mount', carry }`, or null when the name is neither. */
export function knownCarrier(name) {
  const mount = mountCarry(name);
  if (mount !== null) return { kind: 'mount', carry: mount };
  const bag = bagCarry(name);
  return bag === null ? null : { kind: 'bag', carry: bag };
}

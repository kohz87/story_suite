// What a name says by its head noun (the last word, before any " of "): "Brown mare" is a horse, "Reed handcart" a cart, "Horse feed" is neither. Pure.

import { KIND_CARRY } from './gear/carry-parts/mount-kinds.js';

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

/** The kind of mount or cart a name says ("Brown mare" → horse, "Reed handcart" → cart), or null when the name is no mount's. */
export function mountKind(name) {
  const noun = headNoun(name);
  const kind = MOUNT_WORD[noun] ?? noun;
  return Object.hasOwn(KIND_CARRY, kind) ? kind : null;
}

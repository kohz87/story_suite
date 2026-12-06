// Whether two item names are near (the itemNear rule's reading, and the cartLoad rule's for `in:` and `on:` names).

import { looseKey } from '../../scene/names.js';

const wordsOf = name => looseKey(name).replace(/ #.*$/, '').split(' ').filter(Boolean);
const within = (some, all) => some.length > 0 && some.every(word => all.includes(word));

/** Whether two names are near: every word of one is in the other (each as looseKey reads it). */
export function nearNames(a, b) {
    const x = wordsOf(a);
    const y = wordsOf(b);
    return within(x, y) || within(y, x);
}

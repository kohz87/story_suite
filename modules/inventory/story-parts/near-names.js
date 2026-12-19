// Whether two item names are near (the itemNear rule's reading, and the cartLoad rule's for `in:` and `on:` names), or name the same kind of thing
// (the itemHead rule's reading: the same last word, the name said of the item as a phrase).

import { looseKey, portionless } from '../../scene/names.js';

const wordsOf = name => looseKey(name).replace(/ #.*$/, '').split(' ').filter(Boolean);
const within = (some, all) => some.length > 0 && some.every(word => all.includes(word));

/** Whether two names are near: every word of one is in the other (each as looseKey reads it). */
export function nearNames(a, b) {
    const x = wordsOf(a);
    const y = wordsOf(b);
    return within(x, y) || within(y, x);
}

// One word made singular ("spikes" → "spike", "boxes" → "box", "berries" → "berry"); "knives" stays apart from "knife".
const singular = word => (/[^aeiou]ies$/.test(word) ? `${word.slice(0, -3)}y` : /(?:s|x|z|ch|sh)es$/.test(word) ? word.slice(0, -2) : /[^s]s$/.test(word) ? word.slice(0, -1) : word);

// A name's last word, what kind of thing it is: before any " of " ("Ledger of Debts" is a ledger), without brackets or portion words. '' for a
// word under three letters.
function headOf(name) {
    const words = portionless(name).split(/\s+of\s+/)[0].split(/[^\p{L}\p{N}']+/u).filter(Boolean);
    const last = singular(words.at(-1) ?? '');
    return last.length >= 3 ? last : '';
}

/** Whether two different names end on the same word ("Iron throwing-spikes" and "Balanced throwing-spikes"): the same kind of thing told another way. */
export function sameHead(a, b) {
    const x = headOf(a);
    return x !== '' && x === headOf(b);
}

// A text's words in their order, each singular, without case, hyphens or punctuation.
const runOf = text => String(text ?? '').toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean).map(singular);

/** Whether one of `texts` (an item's name, notes and description) says `name` as a phrase, its words in a row: "Iron throwing-spikes" of spikes described as "heavy iron throwing-spikes". */
export function toldIn(name, texts) {
    const want = runOf(portionless(name));
    if (!want.length) return false;
    return texts.filter(text => typeof text === 'string').some(text => {
        const have = runOf(text);
        for (let at = 0; at + want.length <= have.length; at += 1) if (want.every((word, n) => have[at + n] === word)) return true;
        return false;
    });
}

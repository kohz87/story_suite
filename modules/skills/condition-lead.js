// The words that lead the Condition line: the wound word and the strain word, lower case, each only when it is not the first stage ("wounded,
// tired"). The free text (other states, gear) follows after a semicolon: "wounded, tired; left boot soaked". Pure.

import { woundWord, WOUND_MAX } from './condition-wounds.js';
import { strainWord, STRAIN_MAX } from './condition-strain.js';

const tidy = text => String(text ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();

/** The lead words of a condition ({ wounds, strain }): [] for a healthy, rested person. */
export function leadWords({ wounds = 0, strain = 0 } = {}) {
    const words = [];
    if (Number.isSafeInteger(wounds) && wounds > 0) words.push(woundWord(Math.min(WOUND_MAX, wounds)).toLowerCase());
    if (Number.isSafeInteger(strain) && strain > 0) words.push(strainWord(Math.min(STRAIN_MAX, strain)).toLowerCase());
    return words;
}

/**
 * The free text without a lead the text already starts with: "wounded, tired; left boot soaked" is "left boot soaked" when the lead words are
 * wounded and tired (the narrator may copy the lead into its own Condition text). Any other text is kept whole.
 */
export function stripLead(text, words) {
    const clean = tidy(text);
    const cut = clean.indexOf(';');
    if (cut < 0) return clean;
    const head = clean.slice(0, cut).split(',').map(part => part.trim().toLowerCase()).filter(Boolean);
    return head.length && head.every(part => words.includes(part)) ? clean.slice(cut + 1).trim() : clean;
}

/** The whole Condition line's text: the lead words, a semicolon, then the free text (its own lead stripped); either part alone when the other is empty. */
export function conditionLead({ wounds = 0, strain = 0, text = '' } = {}) {
    const words = leadWords({ wounds, strain });
    return [words.join(', '), stripLead(text, words)].filter(Boolean).join('; ');
}

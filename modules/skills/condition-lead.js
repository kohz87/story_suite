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

/** The whole Condition line's text: the lead words, a semicolon, then the free text; either part alone when the other is empty. */
export function conditionLead({ wounds = 0, strain = 0, text = '' } = {}) {
    const lead = leadWords({ wounds, strain }).join(', ');
    return [lead, tidy(text)].filter(Boolean).join('; ');
}

// The words that lead the Condition line: the wound word and the strain word, lower case, each only when it is not the first stage ("wounded,
// tired"). The free text (other states, gear) follows after a semicolon: "wounded, tired; left boot soaked". Pure.

import { woundWord, WOUND_MAX, WOUND_STAGES } from './condition-wounds.js';
import { strainWord, STRAIN_MAX, STRAIN_STAGES } from './condition-strain.js';

const STAGE_WORDS = new Set([...WOUND_STAGES, ...STRAIN_STAGES].map(word => word.toLowerCase()));
const parts = text => text.split(',').map(part => part.trim().toLowerCase()).filter(Boolean);
const tidy = text => String(text ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();

/** The lead words of a condition ({ wounds, strain }): [] for a healthy, rested person. */
export function leadWords({ wounds = 0, strain = 0 } = {}) {
    const words = [];
    if (Number.isSafeInteger(wounds) && wounds > 0) words.push(woundWord(Math.min(WOUND_MAX, wounds)).toLowerCase());
    if (Number.isSafeInteger(strain) && strain > 0) words.push(strainWord(Math.min(STRAIN_MAX, strain)).toLowerCase());
    return words;
}

/**
 * The free text without a lead the text starts with (the narrator may copy the lead into its own Condition text, and the lead may have moved
 * since). Before a semicolon, any list of stage words is a lead: "wounded, tired; left boot soaked" is "left boot soaked". With no semicolon
 * the text goes only when it says nothing but the lead's own words now. Any other text is kept whole.
 */
export function stripLead(text, words) {
    const clean = tidy(text);
    const cut = clean.indexOf(';');
    const head = parts(cut < 0 ? clean : clean.slice(0, cut));
    const isLead = head.length > 0 && head.every(part => (cut < 0 ? words.includes(part) : STAGE_WORDS.has(part)));
    return isLead ? (cut < 0 ? '' : clean.slice(cut + 1).trim()) : clean;
}

/** The whole Condition line's text: the lead words, a semicolon, then the free text (its own lead stripped); either part alone when the other is empty. */
export function conditionLead({ wounds = 0, strain = 0, text = '' } = {}) {
    const words = leadWords({ wounds, strain });
    return [words.join(', '), stripLead(text, words)].filter(Boolean).join('; ');
}

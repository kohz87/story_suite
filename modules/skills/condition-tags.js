// The condition tags a card shows, in order: wounds (red), strain (amber), other states (blue) and gear damage (grey). Each tag is { kind, text }.
// The colours are the card's (ui/); this file only names the kind. Pure.

import { woundWord } from './condition-wounds.js';
import { strainWord } from './condition-strain.js';

const clean = list => (Array.isArray(list) ? list : []).map(item => String(item ?? '').replace(/\s+/gu, ' ').trim()).filter(Boolean);

/** The tags of a condition: a wound tag and a strain tag only when they are not the first stage; `other` and `gear` are the free words. */
export function conditionTags({ wounds = 0, strain = 0, other = [], gear = [] } = {}) {
    const tags = [];
    if (wounds > 0) tags.push({ kind: 'wounds', text: woundWord(wounds) });
    if (strain > 0) tags.push({ kind: 'strain', text: strainWord(strain) });
    for (const text of clean(other)) tags.push({ kind: 'other', text });
    for (const text of clean(gear)) tags.push({ kind: 'gear', text });
    return tags;
}

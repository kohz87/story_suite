// Whether someone NPC State keeps can talk yet (owner's chat, 21 Dec: a hatched infant was given a secret and whispered it in whole sentences). A newborn,
// an infant, a baby, a toddler, a hatchling, someone under 3 or an animal cannot: the Director makes up no secret for them, never asks them to tell one,
// and gives them no news to pass on. Pure over the dossier, read anew each time, so someone who grows talks again.
//
// What decides, in order: an animal by what they are (species or role: "horse", "Kael's hound"; a dragon in a person's form is a person); the age they
// look, then their age (under 3: no; 4 or more: yes; 3 is NPC State's number for "newborn" and "toddler" alike, so the words decide); then the first words
// of their condition, role, gender and current look ("Newborn human infant girl …", "newly hatched"). Someone else's baby is not theirs ("carries her
// newborn", "nursemaid to the infant prince"); history (background, personality) is not the body they have now.

import { headNoun, mountKind } from '../inventory/mount-name.js';

const BABY = /(?<![\p{L}-])(?:new-?borns?|(?:newly|just|freshly)[ -](?:born|hatched)|infants?|bab(?:y|ies|es?)|toddlers?|hatchlings?|neonates?)(?![\p{L}-])/iu;
// (a phrase's own words end where it starts on someone or something else: "nursemaid | to the infant prince", "tired, | carries her newborn")
const ELSE = /\s(?:to|of|for|with|at|in|on|and|or|by|from|near|beside|after|while|whose|who|her|his|their|my|your|our|its|carr(?:y|ies|ied|ying)|hold(?:s|ing)?|held|cradl(?:es|ed|ing)|nurs(?:es|ed|ing)|feed(?:s|ing)?|fed|mind(?:s|ing)|tend(?:s|ing)|watch(?:es|ing))\s.*$/iu;
const ANIMAL = new Set(['animal', 'beast', 'pet', 'mount', 'dog', 'hound', 'puppy', 'pup', 'wolf', 'fox', 'cat', 'kitten', 'ox', 'cow', 'bull', 'goat', 'sheep',
    'pig', 'boar', 'bird', 'hawk', 'falcon', 'owl', 'crow', 'foal', 'calf', 'lamb', 'rat', 'mouse']);
const BEASTS_OF_BURDEN = new Set(['horse', 'pony', 'mule', 'donkey']);
const UNDER_A_YEAR = /\d\s*(?:months?|weeks?|days?|hours?|moons?)\b/u;
const IN_YEARS = /\d\s*(?:years?|yrs?|y\.?o)\b/u;

const text = value => (typeof value === 'string' ? value.normalize('NFKC').toLowerCase() : '');
const phrases = value => text(value).split(/[,;.!?:(—–]/u);
const ownWords = phrase => ` ${phrase} `.replace(ELSE, ' ');
const babyWords = value => BABY.test(ownWords(value));
const isAnimal = value => phrases(value).some(phrase => ANIMAL.has(headNoun(phrase)) || BEASTS_OF_BURDEN.has(mountKind(phrase)));

// What an age says: false (under 3, or a baby's word), true (4 or more), or null (nothing, or 3).
function ageSays(value) {
    const said = text(value);
    const numbers = (said.match(/\d+(?:\.\d+)?/gu) ?? []).map(Number);
    if (numbers.length) {
        const years = UNDER_A_YEAR.test(said) && !IN_YEARS.test(said) ? 0 : Math.min(...numbers);
        if (years < 3) return false;
        if (years >= 4) return true;
    }
    return babyWords(said) ? false : null;
}

// The look they have now: the current form's, else their own.
const looksNow = npc => (Array.isArray(npc.appearanceForms) && npc.currentForm ? npc.appearanceForms.find(form => form?.name === npc.currentForm)?.appearance : null) ?? npc.appearance;

/** Whether `npc` (an NPC State dossier) can talk yet; true when nothing says otherwise. */
export function canTalk(npc) {
    if (!npc || typeof npc !== 'object') return true;
    if (isAnimal(npc.species) || isAnimal(npc.role)) return false;
    for (const age of [npc.apparentAge, npc.age]) {
        const says = ageSays(age);
        if (says !== null) return says;
    }
    const tags = [...phrases(npc.condition), ...phrases(npc.role), ...phrases(npc.gender)];
    const looks = [looksNow(npc), npc.overallAppearance].map(look => phrases(look)[0]);
    return ![...tags, ...looks].some(babyWords);
}

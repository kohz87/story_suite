// Whether someone NPC State keeps can talk yet (owner's chat, 21 Dec: a hatched infant was given a secret and whispered it in whole sentences). A newborn,
// an infant, a baby, a toddler, a hatchling, someone under 3 or an animal cannot: the Director makes up no secret for them, never asks them to tell one,
// and gives them no news to pass on. Pure over the dossier, read anew each time, so someone who grows talks again.
//
// What decides, in order: an animal by what they are (species, or a role such as "pack mule", "Kael's hound"; a dragon in a person's form is a person);
// the age they look, then their age (3 or less: no, for NPC State stores `looks: newborn`, "infant" and "toddler" as ~3; more: yes); then the own words of
// their condition, role, gender and current look ("Newborn human infant girl …", "newly hatched"). Someone else's baby is not theirs ("carries her
// newborn", "nursemaid to the infant prince"); history (background, personality) is not the body they have now.

import { headNoun, mountKind } from '../inventory/mount-name.js';

const BABY = /(?<![\p{L}-])(?:new-?borns?|(?:newly|just|freshly)[ -](?:born|hatched)|infants?|bab(?:y|ies|es?)|toddlers?|hatchlings?|neonates?)(?![\p{L}-])/iu;
// (a phrase's own words end where it starts on someone or something else: "nursemaid | to the infant prince", "tired, | carries her newborn")
const ELSE = /\s(?:to|of|for|with|at|in|on|and|or|by|from|near|beside|after|while|whose|who|her|his|their|my|your|our|its|carr(?:y|ies|ied|ying)|hold(?:s|ing)?|held|cradl(?:es|ed|ing)|nurs(?:es|ed|ing)|feed(?:s|ing)?|fed|mind(?:s|ing)|tend(?:s|ing)|watch(?:es|ing))\s.*$/iu;
// (a role names an animal by these alone; a species by any: a person may be "the Bull" or "Varn's pet", never of the species "bull")
const ANIMAL_ROLE = new Set(['animal', 'mount', 'steed', 'dog', 'hound', 'puppy', 'foal', 'horse', 'pony', 'mule', 'donkey']);
const ANIMAL = new Set([...ANIMAL_ROLE, 'beast', 'pet', 'pup', 'wolf', 'fox', 'cat', 'kitten', 'ox', 'cow', 'bull', 'goat', 'sheep', 'pig', 'boar', 'bird', 'hawk',
    'falcon', 'owl', 'crow', 'calf', 'lamb', 'rat', 'mouse']);
const UNDER_A_YEAR = /\d\s*(?:months?|weeks?|days?|hours?|moons?)\b/u;
const YEARS = /(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y\.?o)\b/gu;

const text = value => (typeof value === 'string' ? value.normalize('NFKC').toLowerCase() : '');
const phrases = value => text(value).split(/[,;.!?:(—–]/u);
const ownWords = phrase => ` ${phrase} `.replace(ELSE, ' ');
const babyWords = value => BABY.test(ownWords(value));
const isAnimal = (value, words) => phrases(value).some(phrase => words.has(headNoun(phrase)) || words.has(mountKind(phrase)));

// What an age says: false (3 or less, or a baby's word), true (more), or null (nothing). The years said ("25 years, 2 months": 25), else months, weeks or
// days (under a year), else the lowest number ("25 / looks 14").
function ageSays(value) {
    const said = text(value);
    const numbers = (said.match(/\d+(?:\.\d+)?/gu) ?? []).map(Number);
    if (numbers.length) {
        const years = [...said.matchAll(YEARS)].map(found => Number(found[1]));
        return (years.length ? Math.min(...years) : UNDER_A_YEAR.test(said) ? 0 : Math.min(...numbers)) > 3;
    }
    return babyWords(said) ? false : null;
}

// The look they have now: the current form's, else their own.
const looksNow = npc => (Array.isArray(npc.appearanceForms) && npc.currentForm ? npc.appearanceForms.find(form => form?.name === npc.currentForm)?.appearance : null) ?? npc.appearance;

/** Whether `npc` (an NPC State dossier) can talk yet; true when nothing says otherwise. */
export function canTalk(npc) {
    if (!npc || typeof npc !== 'object') return true;
    if (isAnimal(npc.species, ANIMAL) || isAnimal(npc.role, ANIMAL_ROLE)) return false;
    for (const age of [npc.apparentAge, npc.age]) {
        const says = ageSays(age);
        if (says !== null) return says;
    }
    const tags = [...phrases(npc.condition), ...phrases(npc.role), ...phrases(npc.gender)];
    // (a look up to its first sentence's end: "Tiny, wrinkled newborn girl with …" is hers, "Tall woman in a grey shawl, a baby …" is not)
    const looks = [looksNow(npc), npc.overallAppearance].map(look => text(look).split(/[.!?;:(—–]/u)[0]);
    return ![...tags, ...looks].some(babyWords);
}

// Whether someone NPC State keeps can talk yet (owner's chat, 21 Dec: a hatched infant was given a secret and whispered it in whole sentences). A newborn,
// an infant, a baby, a toddler, a hatchling, someone under 3 or an animal cannot: the Director makes up no secret for them, never asks them to tell one,
// and gives them no news to pass on. Pure over the dossier, read anew each time, so someone who grows talks again. When unsure, they talk: a person
// wrongly kept quiet is worse than an infant missed.
//
// What decides, in order: an animal by what they are now (the current form when one is set: a wolf shifter in a man's form talks; else the species, but
// not a mythic one, "fox (kitsune)", "nine-tailed fox"; or a role such as "pack mule", "Kael's hound", but not a nickname, "the Hound"); the age they look,
// then their age (3 or less: no, for NPC State stores `looks: newborn`, "infant" and "toddler" as ~3; more, or decades and centuries: yes); then the own
// words of their condition, role, gender and current look ("Newborn human infant girl …", "newly hatched", "a few days old"). Someone else's baby is not
// theirs ("carries her newborn", "nursemaid to the infant prince"), nor is a saying ("sleeps like a baby", "baby face", "baby sitter"); history
// (background, personality) is not the body they have now.

import { headNoun, mountKind } from '../inventory/mount-name.js';
import { formKey } from '../people/appearance/appearance-text.js';

const BABY = /(?<![\p{L}-])(?:new[- ]?borns?|(?:newly|just|freshly|recently)[ -](?:born|hatched)|infants?|bab(?:y|ies)|toddlers?|hatchlings?|neonates?)(?![\p{L}-])/iu;
// (sayings that name no baby of theirs: taken out before the words above are read)
const SAYING = /(?:like|as) an? (?:[\p{L}-]+ )?(?:new[- ]?born|bab(?:y|e)|infant|toddler|hatchling)s?(?![\p{L}])|(?<![\p{L}])(?:bab(?:y|ies)[ -](?:face[sd]?|faced|sitt(?:ers?|ing)|blue|fat|teeth|soft|smooth|brothers?|sisters?|doll)|infant(?:ry)?[ -](?:school|class|teacher|ward|care|mortality)|bab(?:y|ies) of the \p{L}+)(?![\p{L}])/gu;
// (young by a count, said first in a phrase and ending it or naming them: "a few days old", "Tiny girl, two weeks old", "A one-year-old girl"; "a scar a few
// days old" and "three-day-old stubble" are not theirs)
const DAYS_OLD = /^\s*(?:an?\s)?(?:(?:only|just|barely|not yet|but)\s)?(?:(?:a few|few|several|some|an?|one|two|three|four|five|six|seven|eight|nine|ten|\d+)[- ](?:hours?|days?|weeks?|months?|moons?)|(?:an?|one|two|three|[0-3])[- ]years?)[- ]old(?=\s*$|\s+(?:\p{L}+\s)?(?:girl|boy|child|infant|baby|babe|son|daughter|twins?|hatchling|newborn|human|elf|dwarf|prince|princess|foal|pup|kit|cub|dragon|thing)s?(?![\p{L}]))/u;
const BORN_AGO = /(?<![\p{L}])(?:born|hatched) (?:only |just |barely )?(?:a few|an?|one|two|three|several|some|\d+) (?:hours?|days?|weeks?) ago(?![\p{L}])/u;
// (a phrase's own words end where it starts on someone or something else: "nursemaid | to the infant prince", "tired, | carries her newborn", "a woman
// | and a newborn"; "wrinkled and squalling newborn" is one)
const ELSE = /\s(?:to|of|for|with|at|in|on|(?:and|or)(?=\s(?:an?|the|some|two|twins?)\s)|by|from|near|beside|after|while|whose|who|her|his|their|my|your|our|its|carr(?:y|ies|ied|ying)|hold(?:s|ing)?|held|cradl(?:es|ed|ing)|nurs(?:es|ed|ing)|feed(?:s|ing)?|fed|mind(?:s|ing)|tend(?:s|ing)|watch(?:es|ing)|deliver(?:s|ing)|delivered(?=\s(?:an?|the)\s))\s.*$/iu;
// (a role names an animal by these alone; a species by any: a person may be "the Bull" or "Varn's pet", never of the species "bull")
const ANIMAL_ROLE = new Set(['animal', 'mount', 'steed', 'dog', 'hound', 'puppy', 'foal', 'horse', 'pony', 'mule', 'donkey']);
const ANIMAL = new Set([...ANIMAL_ROLE, 'beast', 'pet', 'pup', 'wolf', 'fox', 'cat', 'kitten', 'ox', 'cow', 'bull', 'goat', 'sheep', 'pig', 'boar', 'bird', 'hawk',
    'falcon', 'owl', 'crow', 'calf', 'lamb', 'rat', 'mouse']);
// (a species more than an animal: another name in brackets, or a word of myth or of a people)
const MYTHIC = /[([]|(?<![\p{L}])(?:\p{L}+-tailed|kitsune|spirit|yokai|youkai|demon|divine|celestial|fae|fey|god(?:dess)?|talking|sapient|sentient|shifter|shapeshifter|were\p{L}*|\p{L}*-?(?:kin|folk))(?![\p{L}])/u;
const UNDER_A_YEAR = /\d\s*(?:months?|weeks?|days?|hours?|moons?)\b/u;
const YEARS = /(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y\.?o)\b/gu;
// (an age in words past ten is grown: "twenty-two", "a hundred winters", "three decades")
const GROWN = /(?<![\p{L}])(?:eleven|twelve|\p{L}+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|score|decades?|centur(?:y|ies)|millenni\p{L}*|a?eons?)(?![\p{L}])/u;
const COUNT = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

const text = value => (typeof value === 'string' ? value.normalize('NFKC').toLowerCase() : '');
const phrases = value => text(value).split(/[,;.!?:(—–]/u);
const ownWords = phrase => ` ${phrase.replace(SAYING, ' ').replace(/(?<![\p{L}])babes? in arms(?![\p{L}])/gu, 'infant')} `.replace(ELSE, ' ');   // ("a babe in arms": one)
const babyWords = value => BABY.test(ownWords(value)) || DAYS_OLD.test(value) || BORN_AGO.test(ownWords(value));
const isAnimal = (value, words) => phrases(value).some(phrase => words.has(headNoun(phrase)) || words.has(mountKind(phrase)));
// (a role's own words, a nickname aside: "the Hound", "sellsword, the Dog", not "the baron's hound"; "knight | who rides a horse")
const nickname = phrase => /^\s*the\s/u.test(phrase) && !/\p{L}['’]s?\s/u.test(phrase);
const animalRole = role => phrases(role).map(ownWords).some(phrase => !nickname(phrase) && isAnimal(phrase, ANIMAL_ROLE));
// (a form's name, "wolf form", or its look's first words, "A huge grey wolf | with amber eyes", "Broad man | built like an ox")
const animalForm = form => isAnimal(text(form?.name).replace(/\b(?:form|shape|guise|aspect)\b/gu, ' '), ANIMAL)
    || isAnimal(ownWords(phrases(form?.appearance)[0] ?? '').split(/\s(?:like|as)\s/u)[0], ANIMAL);

// What an age says: false (3 or less, or a baby's word), true (more), or null (nothing). Words past ten, decades or centuries: grown; else the years said
// ("25 years, 2 months": 25), else months, weeks or days (under a year), else the lowest number ("25 / looks 14"; "two": 2).
function ageSays(value) {
    if (GROWN.test(text(value))) return true;
    const said = text(value).replace(/(?<=\d),(?=\d{3}(?!\d))/gu, '').replace(/(?<![\p{L}])(?:zero|one|two|three|four|five|six|seven|eight|nine|ten)(?![\p{L}])/gu, word => String(COUNT[word]));
    const numbers = (said.match(/\d+(?:\.\d+)?/gu) ?? []).map(Number);
    if (numbers.length) {
        const years = [...said.matchAll(YEARS)].map(found => Number(found[1]));
        return (years.length ? Math.min(...years) : UNDER_A_YEAR.test(said) ? 0 : Math.min(...numbers)) > 3;
    }
    return babyWords(said) ? false : null;
}

// The form they are in now (a set current form's entry, matched as NPC State matches it; none written: its name alone), else null.
function formNow(npc) {
    if (typeof npc.currentForm !== 'string' || !formKey(npc.currentForm)) return null;
    return (Array.isArray(npc.appearanceForms) ? npc.appearanceForms.find(form => formKey(form?.name ?? '') === formKey(npc.currentForm)) : null) ?? { name: npc.currentForm };
}

/** Whether `npc` (an NPC State dossier) can talk yet; true when nothing says otherwise. */
export function canTalk(npc) {
    if (!npc || typeof npc !== 'object') return true;
    const form = formNow(npc);
    if (form ? animalForm(form) : !MYTHIC.test(text(npc.species)) && isAnimal(npc.species, ANIMAL)) return false;
    if (animalRole(npc.role)) return false;
    for (const age of [npc.apparentAge, npc.age]) {
        const says = ageSays(age);
        if (says !== null) return says;
    }
    const tags = [...phrases(npc.condition), ...phrases(npc.role), ...phrases(npc.gender)];
    // (a look up to its first sentence's end: "Tiny, wrinkled newborn girl with …" is hers, "Tall woman in a grey shawl, a baby …" is not; each of its
    // phrases for a count said first: "Tiny girl, two weeks old")
    const looks = [form?.appearance ?? npc.appearance, npc.overallAppearance].map(look => text(look).split(/[.!?;:(—–]/u)[0]);
    return ![...tags, ...looks].some(babyWords) && !looks.some(look => look.split(',').some(phrase => DAYS_OLD.test(phrase)));
}

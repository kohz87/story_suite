/* Whether a portrait may tell of a person's figure. One rule (owner, 13 Dec): a child's word or an age under 18 anywhere in what is written of them says no;
   everyone else is told of as an adult. */
import { agesIn } from '../../appearance/appearance-physical-parts/age-said.js';
import { AGE_NUMBER_WORD_RE, normalizedAgeText, parseEnglishAgeNumber } from '../../core/core-identity-parts/shared-age-text.js';
import { CHILD } from '../../core/core-identity-parts/child-words.js';

const ADULT = 18;
const WORD = `(?!one\\b(?![ -](?:hundred|years?)))${AGE_NUMBER_WORD_RE}`;
const numberOf = word => (/^\d+$/.test(word) ? Number(word) : parseEnglishAgeNumber(word));

// In an age, every number counts ("25 / looks 14", "17.5", "over 12") but a count of centuries, a "3rd", and the months after the years.
const NOT_YEARS = new RegExp(`\\b(?:\\d+|${AGE_NUMBER_WORD_RE}) (?:hundreds?|thousands?|centur(?:y|ies)|millenni(?:um|a)|decades?)\\b(?: and (?:\\d+|${AGE_NUMBER_WORD_RE})\\b)?|(?<=\\b(?:years?|yrs?)),? (?:and )?\\d+ (?:months?|weeks?|days?)\\b`, 'g');
const NUMBERS = new RegExp(`\\d+(?!\\d|(?:st|nd|rd|th)\\b)|\\b${WORD}(?![a-z])`, 'g');
// ("nearly 18", "18 soon", "not yet 20", "<18")
const NOT_YET = /<|\b(?:nearly|almost|not|never|under|below|less|fewer|no older|at most|until|till|before|soon|next|turning|months?|moons?|weeks?|days?)\b/;
const ROMAN = /^x?(?:i{1,3}|iv|vi{0,2})$|^(?:viii|ix|x)$/;
function youngAge(value) {
    const text = normalizedAgeText(String(value ?? '').normalize('NFKC')).replace(/[٠-٩]/g, digit => digit.charCodeAt(0) - 0x660).replace(/(\d),(?=\d{3}\b)/g, '$1').replace(NOT_YEARS, '');
    const years = (text.match(NUMBERS) ?? []).map(numberOf);
    return years.some(one => one < ADULT) || (NOT_YET.test(text) && years.some(one => one <= 20)) || CHILD.test(text) || ROMAN.test(text) || /\bminor\b|\b(?:girl|boy)ish\b/.test(text);
}

// In any other text, only a number said as an age: "looks about twelve", "apparent age 12", "a woman of sixteen", "12yo", "twelve years old", and alone between commas.
const NUMBER = `(?:(?:about|around|maybe|perhaps|barely|nearly|only|just|roughly|no older than|no more than|at most)\\s+|~\\s*)*(\\d{1,3}|${WORD})`;
const SAID = [`\\b(?:(?:looks?|appears?|seems?)(?: to be| like)?|aged?:?|(?:woman|man|lady|youth|maid|page|elf|human|body) of)\\s+${NUMBER}(?=\\s*(?:[,.;:)-]|$|(?:years|summers|winters|and|or|with|at|in|to)\\b))`,
    `\\b${NUMBER}[\\s-]*(?:yo|y\\.o|y/o|years?[ -](?:old|of age)|summers|winters)\\b`, `(?<=^|[,(]\\s*)${NUMBER}(?=\\s*(?:[,.;)]|$))`].map(pattern => new RegExp(pattern, 'gi'));
const young = text => CHILD.test(text) || [...agesIn(text), ...SAID.flatMap(pattern => [...text.matchAll(pattern)]).map(found => numberOf(found[1]))].some(years => years < ADULT);
// (a history may speak of their childhood; only the body it gives them counts: "cursed to keep the body of a child of ten")
const BODY_OF = /\b(?:body|bodies|face|form|shape) of an? [^.;]*/gi;
// A body they were born or hatched in ("took the form of a human newborn girl") is not the one they have once their apparent age is 18 or more,
// unless what is written of them says it lasts ("cursed to keep the body of a newborn", "has stayed in it"). Only the birth words are set
// aside: the rest of the phrase is read as before ("the body of a baby-faced girl of twelve", "a girl of ten, small as a newborn" still count).
const BIRTH_FORM = /^((?:body|bodies|face|form|shape) of an? )((?:[\p{L}-]+ ){0,2}?)(?:new-?born|infant|baby|babe|hatchling)(?![\p{L}-])(?: (?:girl|boy|child|daughter|son))?/iu;
const LASTING = /\b(?:keeps?|kept|keeping|still|forever|ever since|since then|always|trapped|stuck|stays?|stayed|remains?|remained|to this day|outgr\w*|never (?:grew|grows|grown|ages?|aged)|grows? no older|no older|grew no|(?:has|have|hasn't|has not|never|not) (?:grown|aged)|lives as|living as|as one\b|frozen|cursed|unchanged|permanent\w*)\b/i;
const birthOnly = phrase => {
    const form = BIRTH_FORM.exec(phrase);
    return Boolean(form) && !young(form[2]) && !young(phrase.slice(form[0].length));
};
// (set aside only while nothing in the history says the form lasts, and the history says no child's word and no number under 18 once those
// phrases are out: "She is twelve now")
const bodyTold = (texts, grown) => {
    const all = texts.map(text => String(text ?? '')).join('\n');
    const phrases = all.match(BODY_OF) ?? [];
    const births = grown && !LASTING.test(all) ? phrases.filter(birthOnly) : [];
    const rest = births.reduce((left, phrase) => left.replace(phrase, ' '), all).normalize('NFKC');
    const child = young(rest) || (rest.match(NUMBERS) ?? []).map(numberOf).some(years => years < ADULT);
    return births.length && !child ? phrases.filter(phrase => !births.includes(phrase)) : phrases;
};

/** → 'adult' (the figure may be told) or 'minor' (a child's word or an age under 18 is there). */
export function portraitAgeStanding(person = {}) {
    const form = person.currentFormUnknown ? '' : person.currentForm;
    const formLooks = (Array.isArray(person.appearanceForms) ? person.appearanceForms : []).filter(one => form && one?.name === form).map(one => one.appearance);
    const ageTexts = [person.age, person.apparentAge ?? person.apparent_age];
    if (ageTexts.some(youngAge)) return 'minor';
    const grown = (String(person.apparentAge ?? person.apparent_age ?? '').match(NUMBERS) ?? []).length > 0;   // (an age alone may be a dragon's years, not her looks)
    const told = bodyTold([person.personality, person.background], grown);
    const texts = [person.name, person.appearance, person.overallAppearance, person.unclassifiedAppearance, person.role, person.gender ?? person.sex, person.species ?? person.race, person.portraitPromptPositive, form, ...formLooks, ...told];
    return texts.some(text => young(String(text ?? '').normalize('NFKC'))) ? 'minor' : 'adult';
}

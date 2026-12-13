/* Whether a person is clearly an adult, read from how their real age, apparent age and look are written. Fails closed: every part of every given age
   has to be read and be 18 or over; anything not understood is "unknown", which is never treated as adult. */
import { AGE_NUMBER_WORD_RE, normalizedAgeText, parseEnglishAgeNumber } from '../../core/core-identity-parts/shared-age-text.js';
import { agesIn } from '../../appearance/appearance-physical-parts/age-said.js';

const ADULT = 18;
// An estimate ("~18", "about 19") is not clearly 18: a stored apparent age made from "teen" reads as "~13" to "~19". It has to say 20.
const ADULT_ESTIMATE = 20;

const DECADES = Object.freeze({ twenties: 20, thirties: 30, forties: 40, fifties: 50, sixties: 60, seventies: 70, eighties: 80, nineties: 90 });
const YOUNG = /\b(?:new-?borns?|infants?|babies|baby|toddlers?|child(?:ren)?|childlike|kids?|pre-?teens?|tweens?|teen(?:s|age|aged|agers?)?|adolescents?|juveniles?|minors?|underage|under-age|school-?(?:girl|boy|child)s?|girls?|boys?|pubescent|prepubescent|hatchlings?|fledglings?)\b/i;
const YOUNG_LOOK = /\b(?:infants?|toddlers?|child(?:ren)?|childlike|kids?(?! gloves?)|pre-?teens?|teen(?:s|age|aged|agers?)?|adolescents?|juveniles?|underage|school-?(?:girl|boy)s?|girls?|boys?|hatchlings?|fledglings?)\b/i;
const GROWN = /^(?:(?:an?|the)\s+)?(?:(?:young|older|mature|full|fully|grown|fully grown|full-grown)[\s-]+)?(?:adult|grown|grown-up)(?:\s+(?:man|woman|male|female|person))?$|^middle[\s-]aged$|^elderly$|^senior$/;
const AGES_LONG = /^(?:(?:many|several|some|a few|few|two|three|four|five)\s+)?(?:centuries|millennia|hundreds of years|thousands of years)(?:\s+old)?$/;
const LEAD = /^(?:(?:she|he|they|it|age|aged|ages|is|are|looks?|appears?|seems?|apparent|apparently|apparent age|physically|visibly|visually|actually|chronologically|really|real|true|to be|like|of|in|her|his|their|an?|old|by|at least|over|above|more than|past)\s+|(?:age|aged|apparent age|real age|looks?)\s*[:=]\s*)/;
const ROUGHLY = /^(?:(?:about|around|approximately|approx\.?|roughly|circa|maybe|perhaps|probably|some)\s+|~\s*|c\.\s*)/;
const YEARS = '(?:[\\s-]*(?:years?|yrs?|y/?o|winters|summers)(?:[\\s-]*(?:old|of age))?)?(?:\\s+in human (?:years|terms))?';
const ONE = new RegExp(`^(\\d{1,6}|${AGE_NUMBER_WORD_RE})\\+?${YEARS}$`, 'i');
const RANGE = new RegExp(`^(\\d{1,6})\\s*(?:-|to|or)\\s*(\\d{1,6})${YEARS}$`, 'i');
const DECADE = /^(?:(?:very\s+)?(?:early|mid|middle|late)(?:\s*(?:-|to)\s*(?:early|mid|late))?[\s-]+)?(\d{1,3}0)'?s$/;
const DECADE_WORD = /^(?:(?:very\s+)?(?:early|mid|middle|late)(?:\s*(?:-|to)\s*(?:early|mid|late))?[\s-]+)?([a-z]+ties)$/;

const numberOf = text => (/^\d+$/.test(text) ? Number(text) : parseEnglishAgeNumber(text));
const judge = (age, estimate) => (!Number.isFinite(age) ? 'unknown' : age < ADULT ? 'minor' : age >= (estimate ? ADULT_ESTIMATE : ADULT) ? 'adult' : 'unknown');

// One statement ("mid-20s", "looks about 12", "18 years old").
function readStatement(said) {
    let text = said;
    let estimate = false;
    for (let before = null; before !== text;) {
        before = text;
        if (ROUGHLY.test(text)) { estimate = true; text = text.replace(ROUGHLY, ''); }
        text = text.replace(LEAD, '').trim();
    }
    if (/\?$|\s+or so$|[-\s]ish$/.test(text)) { estimate = true; text = text.replace(/\s*\?+$|\s+or so$|[-\s]ish$/, '').trim(); }
    if (YOUNG.test(text)) return 'minor';
    if (GROWN.test(text) || AGES_LONG.test(text)) return 'adult';
    const range = RANGE.exec(text);
    if (range) return judge(Math.min(Number(range[1]), Number(range[2])), estimate);
    const decade = DECADE.exec(text);
    if (decade) return judge(Number(decade[1]), false);
    const word = DECADE_WORD.exec(text);
    if (word) return judge(DECADES[word[1]] ?? Number.NaN, false);
    const one = ONE.exec(text);
    return one ? judge(numberOf(one[1]), estimate) : 'unknown';
}

// NPC State stores an apparent age given in words as an estimate, and "young child" or "young girl" comes out between "~18" and "~29" like "young woman"
// does: such a number says an adult only beside a real age that agrees with it (within ten years).
function storedGuess(apparent, real) {
    const said = /^~\s*(\d{1,3})$/.exec(String(apparent ?? '').trim());
    if (!said || Number(said[1]) < ADULT || Number(said[1]) >= 30) return false;
    const years = String(real ?? '').match(/\d+/g)?.map(Number) ?? [];
    return !years.length || Math.abs(Math.min(...years) - Number(said[1])) > 10;
}

const worst = list => (list.includes('minor') ? 'minor' : list.includes('unknown') || !list.length ? 'unknown' : 'adult');

/** One age as it is written → 'adult' (every part of it is clearly 18 or over), 'minor' (a part says under 18) or 'unknown'; '' when none is given. */
export function ageStanding(value) {
    const given = String(value ?? '').trim();
    if (!given) return '';
    const text = normalizedAgeText(given).replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/["“”.!]+(?=\s|$)/g, '').trim();
    const parts = text.split(/\s*(?:[,;:/()[\]|]|\s-\s|\bbut\b|\bthough\b|\byet\b|\band (?=looks?\b|appears?\b|seems?\b))\s*/).map(part => part.trim()).filter(part => /[a-z\d]/.test(part));
    return worst(parts.filter(part => !/^(?:age|apparent age|real age|looks?|actually)$/.test(part)).map(readStatement));
}

/**
 * A person's standing for a picture: 'adult' only when an age is given and the real age and the apparent age, whichever are given, are both clearly 18 or
 * over, and neither their gender word nor their look, role or own prompt says a child, a girl, a boy or an age under 18; 'minor' when an age or the gender word says under 18;
 * else 'unknown', also for a stored guess ("~24") that no real age backs.
 */
export function portraitAgeStanding(person = {}) {
    const given = [person.age, person.apparentAge ?? person.apparent_age].map(ageStanding).filter(Boolean);
    if (storedGuess(person.apparentAge ?? person.apparent_age, person.age)) given.push('unknown');
    const look = [person.appearance, person.role, person.portraitPromptPositive].map(text => String(text ?? '')).join('. ');
    if (YOUNG.test(String(person.gender ?? person.sex ?? '')) || [...agesIn(look)].some(age => age < ADULT)) given.push('minor');
    // (a word alone may be about something else, "a boy's cap": it only takes away the certainty)
    if (YOUNG_LOOK.test(look)) given.push('unknown');
    return worst(given);
}

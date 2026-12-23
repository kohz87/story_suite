// An animal's age in words: reading "4", "4 years", "19 months", "about 6", and writing a number of months as the Bag and the narrator see it. Pure.

const ABOUT = /^(?:~|c\.|(?:about|around|roughly|approximately|approx\.?|circa|nearly|almost|maybe|perhaps)(?=[\s\d]))\s*/iu;
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const WORD = new RegExp(`^(?:${WORDS.join('|')})(?=[ -])`, 'iu');
const WEEKS = /^(\d{1,3}) ?-?weeks?(?:[ -]?old)?$/iu;
const NEW = /^(?:newborn|(?:under|less than) (?:a|1|one) month(?: old)?)$/iu;
const BOTH = /^(\d{1,3}) ?(?:years?|yrs?|y)[ ,]*(?:and )?(\d{1,2}) ?(?:months?|mos?|m)(?: old)?$/iu;
const ONE = /^(\d{1,3}(?:\.\d)?|a|an|one)(?:[ -]?(years?|yrs?|y|months?|mos?|m))?(?:[ -]?old| of age)?$/iu;

/** `{ years, months, about }` for the age a text gives (a bare number is years), or null when it gives none. */
export function parseAge(text) {
    let said = String(text ?? '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').replace(/^aged?:? /iu, '');
    const about = ABOUT.test(said) || / or so$|ish$/iu.test(said);
    said = said.replace(ABOUT, '').replace(/ or so$|ish$/iu, '');
    said = said.replace(WORD, word => String(WORDS.indexOf(word.toLowerCase()) + 1));
    if (/^(?:a )?yearling$/iu.test(said)) return { years: 1, months: 0, about: true };
    const weeks = WEEKS.exec(said);
    if (weeks) return { years: 0, months: Math.floor(Number(weeks[1]) / 4), about: true };
    if (NEW.test(said)) return { years: 0, months: 0, about: false };
    const both = BOTH.exec(said);
    if (both) return { years: Number(both[1]), months: Number(both[2]), about };
    const one = ONE.exec(said);
    if (!one || (/^[a-z]/iu.test(one[1]) && !one[2])) return null;
    const n = /^\d/.test(one[1]) ? Number(one[1]) : 1;
    if (!/^m/iu.test(one[2] ?? '')) return { years: n, months: 0, about };
    return Number.isInteger(n) ? { years: 0, months: n, about } : null;
}

/** "19 months" under three years, else "4 years" ("about" before a rough one); `perYear`: the months in the story's year. */
export function ageText(months, perYear = 12, about = false) {
    if (months < 1) return 'under a month';
    const years = Math.floor(months / perYear);
    const [n, unit] = years < 3 ? [months, 'month'] : [years, 'year'];
    return `${about ? 'about ' : ''}${n} ${unit}${n === 1 ? '' : 's'}`;
}

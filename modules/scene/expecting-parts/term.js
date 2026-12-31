// How long a kind carries its young, and a span of time in words ("11 months", "3 weeks along", "a year and a month") as days. Pure.

// Days, the first that fits the kind's words.
const TERMS = [
    [/donkey|\bass\b/iu, 365], [/horse|mare|pony|cob\b|stallion|warhorse|charger|unicorn|pegasus|zebra/iu, 340], [/mule|hinny/iu, 350], [/camel/iu, 400], [/elephant|mammoth/iu, 640],
    [/\bcow|cattle|\box(?:en)?\b|bull|bison|buffalo|yak/iu, 283], [/goat|sheep|\bewe\b/iu, 150], [/deer|\belk\b|stag|hind\b|reindeer|caribou/iu, 230], [/\bpig|\bsow\b|boar/iu, 114],
    [/\bbear\b/iu, 220], [/lion|tiger|panther|leopard/iu, 105], [/(?:^|\s)(?:dog|hound|bitch|wolf|fox|jackal|cat)(?:\s|$)/iu, 63], [/rabbit|hare\b/iu, 31],
];
export const HUMAN_DAYS = 280;

/** The days the first of `words` that names a known kind carries, else a person's 280. */
export const termOf = (...words) => words.map(text => TERMS.find(([test]) => test.test(String(text ?? '')))?.[1]).find(Boolean) ?? HUMAN_DAYS;

const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5 };
const PART = /(\d+(?:\.\d+)?|\b(?:half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))[\s-]*(day|week|month|year)s?\b/giu;

/** The days a text's spans add up to, a month being `month` days and a year `year`; null when it holds none. */
export function daysOf(text, { month = 30, year = 365 } = {}) {
    const unit = { day: 1, week: 7, month, year };
    const found = [...String(text ?? '').matchAll(PART)];
    if (!found.length) return null;
    return Math.round(found.reduce((sum, [, n, word]) => sum + (/^\d/.test(n) ? Number(n) : WORDS[n.toLowerCase().split(' ')[0]]) * unit[word.toLowerCase()], 0));
}

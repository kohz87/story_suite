/* The ages a look states ("thirteen-year-old", "of about eighteen", "aged 20", "~15") and whether a piece of a look says an age, for carrying traits
   through a re-description (preserve.js; owner, 3 Dec: Ys grew from thirteen to eighteen and a Refresh kept "Tall, rangy thirteen-year-old girl"
   beside her new look). */

const WORDS = Object.freeze({
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
    fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
});
const AGE = /\b(\d{1,3}|[a-z]+(?:-[a-z]+)?)[- ]years?[- ]old\b|\b(?:of about|aged)\s+(\d{1,3}|[a-z]+(?:-[a-z]+)?)\b|~\s?(\d{1,3})\b/gi;
// (a person word says how old they look too: "girl" against a new "woman")
const PERSON = /\b(?:girl|boy|woman|man|lass|lad|maiden|child|teen(?:ager)?|youth)\b/i;
const numberOf = word => (/^\d+$/.test(word) ? Number(word) : word.toLowerCase().split('-').reduce((sum, part) => sum + (WORDS[part] ?? Number.NaN), 0));

/** The ages (numbers) `text` states. */
export function agesIn(text) {
    const out = new Set();
    for (const match of String(text ?? '').matchAll(AGE)) {
        const age = numberOf(match[1] ?? match[2] ?? match[3]);
        if (Number.isFinite(age) && age > 0 && age < 1000) out.add(age);
    }
    return out;
}

/** Whether a piece of a look says how old the person is or looks. */
export const saysAge = piece => agesIn(piece).size > 0 || PERSON.test(String(piece ?? ''));

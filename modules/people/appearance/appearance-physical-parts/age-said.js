/* The ages a look states as the person's own ("thirteen-year-old", "of about eighteen", "aged 20", "~15"), where they stand, and whether a piece of a
   look says an age, for carrying traits through a re-description (preserve.js) and a change of age to other forms (age-carry.js). Owner, 3 Dec: Ys grew
   from thirteen to eighteen and a Refresh kept "Tall, rangy thirteen-year-old girl" beside her new look. */

const WORDS = Object.freeze({
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
    fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
});
// (a number followed by a measure is a size, not an age: "of about six feet", "~5 ft", "~13 hands high")
const MEASURE = String.raw`(?![-\s]*(?:feet|foot|ft\b|inch(?:es)?\b|hands?\s+(?:high|tall)|spans?\b|cm\b|metres?\b|meters?\b|m\b|lbs?\b|pounds?\b|kg\b|tall\b|'|"))`;
const AGE = new RegExp(String.raw`\b(\d{1,3}|[a-z]+(?:-[a-z]+)?)[- ]years?[- ]old\b|\b(?:of about|aged)\s+(\d{1,3}|[a-z]+(?:-[a-z]+)?)\b${MEASURE}|~\s?(\d{1,3})\b${MEASURE}`, 'gi');
// (a "-year-old" after "with", "carrying" or "holding" in the same sentence is someone else's: "with a two-year-old on her hip")
const OTHERS = /\b(?:with|carrying|holding|cradling|leading)\b[^.;]*$/i;
// (a person word says how old they look too: "girl" against a new "woman")
const PERSON = /\b(?:girl|boy|woman|man|lass|lad|maiden|child|teen(?:ager)?|youth)\b/i;
const numberOf = word => (/^\d+$/.test(word) ? Number(word) : word.toLowerCase().split('-').reduce((sum, part) => sum + (WORDS[part] ?? Number.NaN), 0));

/** The person's own stated ages in `text`: [{ age, word, at }] (`word` the number as written, at index `at`). */
export function ownAgeSpans(text) {
    const value = String(text ?? '');
    const out = [];
    for (const match of value.matchAll(AGE)) {
        const word = match[1] ?? match[2] ?? match[3];
        const age = numberOf(word);
        if (!Number.isFinite(age) || age <= 0 || age >= 1000) continue;
        if (match[1] !== undefined && OTHERS.test(value.slice(0, match.index))) continue;
        // (a "-year-old" number opens the match; an "of about", "aged" or "~" one ends it)
        out.push({ age, word, at: match[1] !== undefined ? match.index : match.index + match[0].length - word.length });
    }
    return out;
}

/** The ages (numbers) `text` states as the person's own. */
export const agesIn = text => new Set(ownAgeSpans(text).map(span => span.age));

/** Whether a piece of a look says how old the person is or looks. */
export const saysAge = piece => agesIn(piece).size > 0 || PERSON.test(String(piece ?? ''));

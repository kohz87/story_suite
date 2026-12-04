/* A person's other forms follow a change of age in the one they are in (owner, 3 Dec: Ys grew from thirteen to eighteen in her Human form and her
   Ephemeral-tail form, the same girl with a tail, still said "thirteen-year-old"). Only a form that states the old age as the person's own changes,
   and only those age words ("thirteen-year-old" becomes "eighteen-year-old"; a sister's age or a size stays); a form with no age (a dragon) is left as it is. */
import { ownAgeSpans, agesIn } from './age-said.js';

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const inWords = n => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : String(n));
// (the new age written as the old was: digits as digits, words in the same case)
const asWritten = (word, age) => {
    if (/^\d+$/.test(word)) return String(age);
    const said = inWords(age);
    if (word === word.toUpperCase()) return said.toUpperCase();
    return /^[A-Z]/.test(word) ? said[0].toUpperCase() + said.slice(1) : said;
};

/** `forms` ([{ name, appearance }]) with the age `before` stated (the current form's old look) changed to the one `after` states in every other form that said it. */
export function carryAgeToForms(forms, currentName, before, after) {
    const was = agesIn(before);
    const now = [...agesIn(after)];
    if (!Array.isArray(forms) || was.size === 0 || now.length !== 1 || was.has(now[0])) return forms;
    const key = String(currentName ?? '').trim().toLowerCase();
    return forms.map(form => {
        const text = String(form?.appearance ?? '');
        // (a form on their own body is only its change: their age is the Look's)
        if (String(form?.name ?? '').trim().toLowerCase() === key || form?.body === 'same') return form;
        const spans = ownAgeSpans(text).filter(span => was.has(span.age));
        if (!spans.length) return form;
        let next = text;
        for (const span of [...spans].reverse()) next = next.slice(0, span.at) + asWritten(span.word, now[0]) + next.slice(span.at + span.word.length);
        return { ...form, appearance: next };
    });
}

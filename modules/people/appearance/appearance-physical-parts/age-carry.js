/* A person's other forms follow a change of age in the one they are in (owner, 3 Dec: Ys grew from thirteen to eighteen in her Human form and her
   Ephemeral-tail form, the same girl with a tail, still said "thirteen-year-old"). Only a form that states the old age changes, and only its age
   words ("thirteen-year-old" becomes "eighteen-year-old"); a form that states no age (a dragon) is left as it is. */
import { agesIn } from './age-said.js';

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const inWords = n => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : String(n));
const AGE_WORD = /\b(\d{1,3}|[a-z]+(?:-[a-z]+)?)(?=[- ]years?[- ]old\b)|(?<=\b(?:of about|aged)\s+)(\d{1,3}|[a-z]+(?:-[a-z]+)?)\b|(?<=~\s?)(\d{1,3})\b/gi;

/** `forms` ([{ name, appearance }]) with the age `before` stated (the current form's old look) changed to the one `after` states in every other form that said it. */
export function carryAgeToForms(forms, currentName, before, after) {
    const was = agesIn(before);
    const now = [...agesIn(after)];
    if (!Array.isArray(forms) || was.size === 0 || now.length !== 1 || was.has(now[0])) return forms;
    const key = String(currentName ?? '').trim().toLowerCase();
    return forms.map(form => {
        const text = String(form?.appearance ?? '');
        if (String(form?.name ?? '').trim().toLowerCase() === key || ![...agesIn(text)].some(age => was.has(age))) return form;
        const next = text.replace(AGE_WORD, word => {
            if (!agesIn(`${word}-year-old`).size || ![...agesIn(`${word}-year-old`)].some(age => was.has(age))) return word;
            const said = /^\d+$/.test(word) ? String(now[0]) : inWords(now[0]);
            return /^[A-Z]/.test(word) ? said[0].toUpperCase() + said.slice(1) : said;
        });
        return next === text ? form : { ...form, appearance: next };
    });
}

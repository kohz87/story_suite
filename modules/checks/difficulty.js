// The difficulty a check line writes: a difficulty word (easy, fair, hard, very hard, near impossible: their numbers are settings), "normal"
// (the default difficulty setting), or a whole number from 1 to 40. Pure.

const WHOLE = /^\d+$/u;

/** The difficulty number for `value`, or null when it is none of these. `numbers` is numbersOf(settings). */
export function dcOf(value, numbers) {
    if (Number.isSafeInteger(value)) return value >= 1 && value <= 40 ? value : null;
    const text = String(value ?? '').trim().toLowerCase().replace(/^dc\s*/u, '').replace(/\s+/gu, ' ');
    if (WHOLE.test(text)) {
        const number = Number(text);
        return number >= 1 && number <= 40 ? number : null;
    }
    if (text === 'normal') return numbers.defaultDc;
    return Object.hasOwn(numbers.words, text) ? numbers.words[text] : null;
}

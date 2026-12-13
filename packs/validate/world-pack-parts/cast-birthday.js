// The job: checking a format 4 world cast entry's `birthday`: "<month number or name> <day>", like "10 27" or "Icewane 27", with an optional year ("Icewane 27, 1204"). Shape only:
// the month and the day count belong to the calendar of the paired game pack (checkPairing, a later job); a month that does not resolve there drops the birthday.

const DATED = /^([1-9]\d?) ([1-9]\d{0,2}), \d{1,6}$/u;
const SHAPE = /^(\d{1,2}|\p{L}[\p{L}'’ -]{0,39}) (\d{1,3})(?:, \d{1,6})?$/u;

/** → the kept text `"<month> <day>"` or `"<month> <day>, <year>"` (spaces collapsed), or undefined after `say('birthday', …)`. */
export function checkBirthday(value, say) {
    const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
    const match = SHAPE.exec(text);
    const month = match && /^\d+$/.test(match[1]) ? Number(match[1]) : null;
    if (!match || month === 0 || Number(match[2]) < 1) return say('birthday', 'birthday must be a month (its number or its name) and a day (a year is optional), like "10 27" or "Icewane 27, 1204".'), undefined;
    return text;
}

/** `appears`: the date from which the story may bring this person in, `"<month number> <day>, <year>"` → the kept text, or undefined after `say('appears', …)`. */
export function checkAppears(value, say) {
    const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
    if (!DATED.test(text)) return say('appears', 'appears must be a month number, a day and a year, like "10 1, 611": before that date a story that starts earlier does not bring this person in.'), undefined;
    return text;
}

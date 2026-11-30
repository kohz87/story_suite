// The job: what the Start section's two editors (start.js and start-greetings.js) share: the checker's problem under a `content.start` field,
// and the rows that edit one date as `start.date` writes it (era, year, month number, day, hour, minute; the month named from the calendar).

import { GREGORIAN } from '../../packs/validate/world-pack-parts/date-anchor.js';
import { fieldRow, setProblem } from '../form/fields.js';

const REQUIRED = ['year', 'month', 'day'];
const DATE_ROWS = [
    ['era', 'text', 'Era', 'A short name for the era, like "CY". Blank: none'],
    ['year', 'number', 'Year', 'A whole number from 0'],
    ['month', 'number', 'Month', 'The month\'s number in the calendar'],
    ['day', 'number', 'Day', 'The day of the month, from 1'],
    ['hour', 'number', 'Hour', 'Blank: the start of the day'],
    ['minute', 'number', 'Minute', 'Blank: on the hour'],
];
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The first problem under `content.start.<field>` (and below it), or ''; `exact` looks at that field alone. */
export function problemAt(ctx, field, exact = false) {
    const at = `content.start.${field}`;
    const found = (ctx.problems ?? []).find(problem => problem.path === at || (!exact && (String(problem.path).startsWith(`${at}.`) || String(problem.path).startsWith(`${at}[`))));
    return found?.message ?? '';
}

// The month's name in the calendar the world is paired with: the open game pack's, or the built-in one.
function monthHint(month, other, greeting) {
    const own = isObject(other) && Array.isArray(other.content?.calendar?.months) && other.content.calendar.months.length ? other.content.calendar.months : null;
    const months = own ?? GREGORIAN;
    const where = own ? (other.name || other.id || 'the open game pack') : 'the built-in calendar';
    if (!Number.isInteger(month)) return `The month's number in the calendar (${where} has ${months.length})`;
    const found = months[month - 1];
    // (a greeting's month is told on its start line row too, so its hint sends nobody to Pairing)
    return found ? `${found.name} in ${where}` : `${where} has ${months.length} months, so this month never comes${greeting ? '' : ': see Pairing'}`;
}

/**
 * The rows of `date`, the one at `content.start.<field>`. `put(key, value)` is one change of one of its keys (`undefined` takes it out; a blank
 * year, month or day is refused under its row). `hints` replaces a row's hint by its key.
 */
export function dateRows(date, ctx, field, put, hints = {}) {
    return DATE_ROWS.map(([key, type, label, hint]) => {
        const said = key === 'month' ? monthHint(date.month, ctx.other, field.startsWith('greetings[')) : hints[key] ?? hint;
        const spec = { type, key: `${field}.${key}`, label, hint: said, value: date[key] ?? (type === 'number' ? null : ''), problem: problemAt(ctx, `${field}.${key}`) };
        const row = fieldRow(spec, (_, value) => {
            const blank = value === null || (typeof value === 'string' && value.trim() === '');
            if (blank && REQUIRED.includes(key)) { setProblem(row, `${label} is needed: a start date has a year, a month and a day.`); return; }
            if (blank) { if (Object.hasOwn(date, key)) put(key, undefined); return; }
            put(key, type === 'number' ? value : value.trim());
        });
        return row;
    });
}

// Turns the Journal's calendar, recorded days and coming-up rows, with the story clock, into the Calendar page's model: every month of the shown year, the events by day, each day's record and the clock to set.

const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
const whole = (value, fallback) => (Number.isInteger(value) ? value : fallback);

// The mock's short month ("1 Oct"); a story calendar's own month names are written whole.
const GREGORIAN = /^(January|February|March|April|May|June|July|August|September|October|November|December)$/;
export const shortMonth = name => (GREGORIAN.test(name) ? name.slice(0, 3) : String(name ?? ''));

const dayKey = (month, day) => `${month}-${day}`;

// A recorded day's own lines: what happened, then the quests taken and done (the journal keeps no clock times).
const linesOf = day => [
  ...(day.happened ?? []).map(text => ({ time: '', text: String(text) })),
  ...(day.quests?.taken ?? []).map(text => ({ time: '', text: `Took: ${text}` })),
  ...(day.quests?.done ?? []).map(text => ({ time: '', text: `Done: ${text}` })),
];

/**
 * `journal` is the Journal view-model; `time` the `director.time` answer. Returns null while the story has no calendar or clock, else
 * { months: [{ name, length, firstWeekday }], weekdays: [letter], year, era, today: { month, day }, events: [{ month, day, date, text }],
 *   records: { 'month-day': [{ time, text }] }, now: { year, month (from 1), day, minutes } | null }.
 */
export function calendarModel(journal, time = null) {
  const calendar = journal?.calendar;
  if (!calendar || !list(calendar.months).length) return null;
  const months = calendar.months.map(m => ({ name: String(m.name ?? ''), length: whole(m.length, 30), firstWeekday: whole(m.firstWeekday, 0) }));
  const week = list(calendar.weekdays);
  const records = {};
  for (const day of list(journal.days)) {
    const lines = linesOf(day);
    if (day.day > 0 && lines.length) records[dayKey(day.month, day.day)] = lines;
  }
  const parts = time?.parts;
  const now = parts && Number.isInteger(parts.year) ? { year: parts.year, month: parts.month, day: parts.day, minutes: whole(parts.minutes, 0) } : null;
  return {
    months,
    weekdays: week.length ? week.map(d => String(d.short ?? '')) : ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    year: whole(calendar.months[0]?.year, now?.year ?? 0),
    era: String(calendar.era ?? ''),
    today: { month: whole(calendar.today?.month, 0), day: whole(calendar.today?.day, 1) },
    events: list(journal.upcoming).filter(row => row.day > 0).map(row => ({ month: row.month, day: row.day, date: String(row.date ?? ''), text: String(row.name ?? '') })),
    records,
    now,
  };
}

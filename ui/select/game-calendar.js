// Turns the Journal's calendar, recorded days and coming-up rows, with the story clock, into the Calendar page's model: every month of the shown year, the events by day, each day's record (its lines, the story's world lines of the day and the ended news) and the clock to set.
import { endedNewsByDay, worldLinesOf, yearOf } from './calendar-news.js';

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
 * { months: [{ name, length, firstWeekday }], weekdays: [letter], year, era, today: { month, day }, events: [{ year, month, day, date, text }],
 *   records: { 'month-day': [{ time, text }] } (the shown year's), now: { year, month (from 1), day, minutes } | null }.
 */
export function calendarModel(journal, time = null) {
  const calendar = journal?.calendar;
  if (!calendar || !list(calendar.months).length) return null;
  const months = calendar.months.map(m => ({ name: String(m.name ?? ''), length: whole(m.length, 30), firstWeekday: whole(m.firstWeekday, 0) }));
  const week = list(calendar.weekdays);
  const parts = time?.parts;
  const year = whole(calendar.months[0]?.year, whole(parts?.year, 0));
  const today = { month: whole(calendar.today?.month, 0), day: whole(calendar.today?.day, 1) };
  // The page shows one year: another year's records stay out of it (a line that names no year is this year's).
  const records = {};
  const dedupe = lines => lines.filter((line, at) => lines.findIndex(other => other.text === line.text) === at);
  for (const day of list(journal.days)) {
    const lines = dedupe([...linesOf(day), ...worldLinesOf(day)]);
    if (day.day > 0 && lines.length && (yearOf(day.date, months[day.month]?.name) ?? year) === year) records[dayKey(day.month, day.day)] ??= lines;
  }
  // Ended news is on the day it was last updated, so news older than the Journal's Past news is still found here.
  for (const [key, extra] of Object.entries(endedNewsByDay(journal.news, months, year))) records[key] = dedupe([...(records[key] ?? []), ...extra]);
  // A coming date that names no year is next year's when it is already behind today (unless it is overdue).
  const eventYear = row => yearOf(row.date, months[row.month]?.name)
    ?? (row.group !== 'late' && (row.month < today.month || (row.month === today.month && row.day < today.day)) ? year + 1 : year);
  const now = parts && Number.isInteger(parts.year) ? { year: parts.year, month: parts.month, day: parts.day, minutes: whole(parts.minutes, 0) } : null;
  return {
    months,
    weekdays: week.length ? week.map(d => String(d.short ?? '')) : ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    year,
    era: String(calendar.era ?? ''),
    today,
    events: list(journal.upcoming).filter(row => row.day > 0).map(row => ({ year: eventYear(row), month: row.month, day: row.day, date: String(row.date ?? ''), text: String(row.name ?? '') })),
    records,
    now,
  };
}

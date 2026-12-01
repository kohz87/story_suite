// Turns the Calendar page's inputs into its view-model: the month model for the grid, the Coming up rows and today's record.
// Input cal = { days, firstWeekday, today (day number), marks ({ [day]: tone }), picked (day number or null), upcoming ([{ date, text }]), record ({ label, lines: [{ time, text }] } or null), now ({ date, time }) }.

const TONES = new Set(['rec', 'warn', 'info', 'bad']);
const num = (value, min, max, fallback) => (Number.isInteger(value) && value >= min && value <= max ? value : fallback);

/** Returns { grid, upcoming, record, now }: the grid model (days, firstWeekday, today, marks, picked), the rows, the record and the clock. */
export function calendarView(cal = {}) {
  const days = num(cal.days, 1, 31, 30);
  const today = num(cal.today, 1, days, null);
  const marks = {};
  for (const [day, tone] of Object.entries(cal.marks ?? {})) {
    const key = num(Number(day), 1, days, null);
    if (key !== null && TONES.has(tone)) marks[key] = tone;
  }
  return {
    grid: { days, firstWeekday: num(cal.firstWeekday, 0, 6, 0), today, marks, picked: num(cal.picked, 1, days, null) },
    upcoming: (Array.isArray(cal.upcoming) ? cal.upcoming : []).filter(row => row && typeof row.text === 'string').map(row => ({ date: String(row.date ?? ''), text: row.text })),
    record: cal.record && typeof cal.record === 'object' ? { label: String(cal.record.label ?? ''), lines: Array.isArray(cal.record.lines) ? cal.record.lines : [] } : null,
    now: { date: String(cal.now?.date ?? ''), time: String(cal.now?.time ?? '') },
  };
}

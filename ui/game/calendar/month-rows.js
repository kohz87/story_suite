// Lays a month out as weeks: day numbers in order, with null for the empty cells before day 1 and after the last day.
// firstWeekday is the column of day 1 (0 is the week's first day); a week is as long as the calendar's (7 unless it says otherwise).

/** Returns the month's weeks (each an array of `week` cells: a day number or null). Throws for a bad day count. */
export function monthRows(firstWeekday = 0, days = 30, week = 7) {
  const length = Number.isInteger(week) && week > 0 && week <= 14 ? week : 7;
  const lead = Number.isInteger(firstWeekday) && firstWeekday >= 0 && firstWeekday < length ? firstWeekday : 0;
  if (!Number.isInteger(days) || days < 1 || days > 400) throw new RangeError(`a month has 1 to 400 days, not ${days}`);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % length !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += length) weeks.push(cells.slice(i, i + length));
  return weeks;
}

// Lays a month out as weeks of seven cells: day numbers in order, with null for the empty cells before day 1 and after the last day.
// firstWeekday is 0 for Monday through 6 for Sunday (the mock's M T W T F S S order).

/** Returns the month's weeks (each an array of 7 cells: a day number or null). Throws for a bad count. */
export function monthRows(firstWeekday = 0, days = 30) {
  const lead = Number.isInteger(firstWeekday) && firstWeekday >= 0 && firstWeekday < 7 ? firstWeekday : 0;
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new RangeError(`a month has 1 to 31 days, not ${days}`);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

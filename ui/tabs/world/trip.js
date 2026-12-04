// Words travel times for the place sheet (8-hour travel days, no half-day rounding).

const DAY_HOURS = 8;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Words a duration in minutes: hours and minutes within a travel day, days and nights on the road beyond it. */
export function timeWords(minutes) {
  const min = Math.round(Number(minutes) || 0);
  if (min <= DAY_HOURS * 60) {
    const hours = Math.floor(min / 60);
    const rest = min % 60;
    return [hours ? plural(hours, 'hour') : '', rest ? plural(rest, 'minute') : ''].filter(Boolean).join(' ') || '0 minutes';
  }
  let days = Math.floor(min / (DAY_HOURS * 60));
  let hours = Math.round((min - days * DAY_HOURS * 60) / 60);
  if (hours >= DAY_HOURS) {
    days += 1;
    hours = 0;
  }
  const nights = Math.ceil(min / (DAY_HOURS * 60)) - 1;
  return plural(days, 'day') + (hours ? ` and ${plural(hours, 'hour')}` : '')
    + (nights ? ` · ${nights > 1 ? `${nights} nights` : 'night'} on the road` : '');
}

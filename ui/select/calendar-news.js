// The news lines of the Calendar's day records: the news that ended on a day (its last-update date names the day) and a day's own world lines.

import { parseDate } from './journal.js';

/** The year a date text names beside its month ("CY 611, Goldwane 12" or "Goldwane 12, 611"), else null; a time ("6:15") is no year. */
export function yearOf(date, monthName) {
  const line = String(date ?? '').toLowerCase();
  const at = line.indexOf(String(monthName ?? '').toLowerCase());
  if (at < 0 || !monthName) return null;
  const found = /^\s*\d+\s*,\s*(-?\d+)(?!\s*:)/.exec(line.slice(at + monthName.length)) ?? /(-?\d+)\s*,\s*$/.exec(line.slice(0, at));
  return found ? Number(found[1]) : null;
}

/**
 * endedNewsByDay(news, months, year) → `{ 'month-day': [{ time: '', text }] }` for the resolved news (stale items out) whose last update
 * (`updatedText`, the date text of the world item) names a day. months: the calendar's months ({ name }); year: the shown year (a date
 * that names another year is left out; one that names none is this year's). Keys use the month index from 0, as the Calendar's records do.
 */
export function endedNewsByDay(news = [], months = [], year = null) {
  const out = {};
  for (const item of Array.isArray(news) ? news : []) {
    if (!item || item.state !== 'resolved' || item.stale === true || typeof item.title !== 'string') continue;
    const at = parseDate(item.updatedText, months);
    if (!at || !(at.day > 0)) continue;
    const named = yearOf(item.updatedText, months[at.month]?.name);
    if (named !== null && year !== null && named !== year) continue;
    (out[`${at.month}-${at.day}`] ??= []).push({ time: '', text: item.title });
  }
  return out;
}

/** A day's own world lines (the day view-model's `world`: the story's world lines of that day) as record lines ({ time: '', text }). */
export function worldLinesOf(day = {}) {
  return (Array.isArray(day?.world) ? day.world : []).filter(line => typeof line === 'string' && line.trim() !== '').map(text => ({ time: '', text }));
}

// The Journal's News split: the news not ended (current, first) and the ended news (the most recently ended, at most ENDED_LIMIT; older ones are in the Calendar).

import { newsRows } from './journal-news.js';

/** How many ended news items the Journal shows; the older ones are reached in the Calendar. */
export const ENDED_LIMIT = 10;

/**
 * splitNews(news, { limit }) → { current, ended, older }: `current` are the news rows not resolved, `ended` the resolved rows (at most `limit`),
 * `older` how many resolved rows the limit left out. Rows come from newsRows (stale items are out of both). The world's order is kept
 * within each group: it lists the news newest first (by last update), so for resolved news that is the most recently ended first.
 */
export function splitNews(news = [], { limit = ENDED_LIMIT } = {}) {
  const rows = newsRows(news);
  const cap = Number.isInteger(limit) && limit >= 0 ? limit : ENDED_LIMIT;
  const current = rows.filter(row => row.state !== 'resolved');
  const ended = rows.filter(row => row.state === 'resolved');
  return { current, ended: ended.slice(0, cap), older: Math.max(0, ended.length - cap) };
}

// Builds the Journal's news: the ongoing rows for the News box and the folded "Past news" box (the last ten ended items and the Calendar link).
import { newsRows } from '../../select/journal-news.js';
import { splitNews } from '../../select/journal-news-split.js';
import { newsRow } from './news-row.js';
import { endedBox } from './news-ended.js';

/**
 * newsList(news, ctx) → { rows, count, past }: `rows` the ongoing news rows (stale items left out), `count` their number, `past` the Past news box
 * (null when there is none). ctx = { prefs, go, editNews(item) }.
 */
export function newsList(news = [], ctx = {}) {
  const items = new Map((Array.isArray(news) ? news : []).map(item => [String(item?.id ?? item?.title), item]));
  const { current, ended, older } = splitNews(news);
  const build = row => newsRow(row, items.get(row.id), ctx);
  return { rows: current.map(build), count: current.length, past: endedBox(ended.map(build), older, ctx) };
}

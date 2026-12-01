// Builds the Journal's News rows: each news item with its state and the day it was last heard; no filters, the World news card keeps those.
import { h } from '../../kit/dom.js';
import { newsRows } from '../../select/journal-news.js';

/** News rows for the Journal (from the world's news); null when there is none. */
export function newsList(news = []) {
  const rows = newsRows(news);
  if (!rows.length) return null;
  return h('div', { class: 'jnl-news', dataset: { count: String(rows.length) } }, rows.map(row => h('div', { class: 'jnl-nrow', dataset: { news: row.id, state: row.state ?? '' } },
    h('span', { class: 'jnl-ntitle' }, row.title),
    h('small', { class: 'jnl-nwhen' }, row.when))));
}

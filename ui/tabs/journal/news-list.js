// Builds the Journal's News rows: each piece of news with the day it was last heard; a tap shows what happened, how you heard it and Edit.
import { h } from '../../kit/dom.js';
import { journalRow } from './journal-row.js';
import { newsRows, heardLine } from '../../select/journal-news.js';

/** The News rows from the world's news (stale items left out); an empty list when there is none. ctx = { editNews(item) }. */
export function newsList(news = [], ctx = {}) {
  const items = new Map((Array.isArray(news) ? news : []).map(item => [String(item?.id ?? item?.title), item]));
  return newsRows(news).map(row => {
    const item = items.get(row.id);
    const heard = Array.isArray(item.heard) ? item.heard : [];
    return journalRow({
      id: row.id, title: row.title, value: row.when,
      detail: [
        item.summary,
        [item.state, heardLine(heard), heard.length > 1 ? `first heard ${heard[0].when}` : ''].filter(Boolean).join(' · '),
        ctx.editNews ? h('button', { type: 'button', class: 'jnl-act', 'aria-label': `Edit ${row.title}`, onClick: () => ctx.editNews(item) }, 'Edit') : null,
      ],
    });
  });
}
